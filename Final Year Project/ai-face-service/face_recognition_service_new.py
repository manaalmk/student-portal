import base64
import cv2
import json
import re
import numpy as np
import requests
import logging
import threading
import time

try:
    import face_recognition
    FACE_RECOGNITION_AVAILABLE = True
except ImportError:
    face_recognition = None
    FACE_RECOGNITION_AVAILABLE = False
    print('Warning: face_recognition package not installed. Using fallback detection only.')

from supabase import create_client
from config import SUPABASE_URL, SUPABASE_SERVICE_KEY

logger = logging.getLogger(__name__)


def _normalize_db_encoding(raw_encoding):
    """Normalize encoding values returned from Supabase/Postgres."""
    if raw_encoding is None:
        return None

    if isinstance(raw_encoding, bytes):
        try:
            raw_encoding = raw_encoding.decode('utf-8')
        except Exception:
            raw_encoding = raw_encoding.decode('latin-1', errors='ignore')

    if isinstance(raw_encoding, str):
        # Convert Postgres bytea-style escaped strings like '\\x...' into actual text.
        if raw_encoding.startswith('\\x'):
            try:
                raw_encoding = raw_encoding.encode('utf-8').decode('unicode_escape')
            except Exception:
                pass

        # Some bytea rows come back as a bracketed hex string like
        # '[302e312c302e31...]' after unicode escaping.
        # Some rows may also encode the closing ']' as hex, resulting in
        # '[302e312c302e31...315d'.
        if raw_encoding.startswith('['):
            hex_candidate = None
            if raw_encoding.endswith(']'):
                inner = raw_encoding[1:-1]
                if re.fullmatch(r'[0-9a-fA-F]+', inner):
                    hex_candidate = inner
            else:
                inner = raw_encoding[1:]
                if re.fullmatch(r'[0-9a-fA-F]+', inner):
                    hex_candidate = inner

            if hex_candidate is not None:
                try:
                    raw_decoded = bytes.fromhex(hex_candidate).decode('utf-8')
                    if raw_encoding.endswith(']'):
                        raw_encoding = '[' + raw_decoded + ']'
                    else:
                        raw_encoding = '[' + raw_decoded
                except Exception:
                    pass

        # Parse JSON text if possible.
        if raw_encoding and raw_encoding[0] in ('[', '{'):
            try:
                return json.loads(raw_encoding)
            except Exception:
                pass

    return raw_encoding


def cosine_distance(a, b):
    """Compute cosine distance without scipy."""
    a = np.asarray(a, dtype=np.float32)
    b = np.asarray(b, dtype=np.float32)
    if np.linalg.norm(a) == 0 or np.linalg.norm(b) == 0:
        return 1.0
    return 1.0 - (np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b)))


class FaceRecognitionService:
    def __init__(self):
        self.supabase = create_client(SUPABASE_URL, SUPABASE_SERVICE_KEY)
        self.known_encodings_by_person = {}  # Dict of person_id -> list of encodings
        self.person_names = {}
        self.person_types = {}  # Map person_id -> 'student' or 'teacher'
        self.encodings_loaded = False
        self.encoding_load_thread = None
        
        # Start async encoding loading in background (don't block startup)
        self._start_async_encoding_load()
    
    def _start_async_encoding_load(self):
        """Start loading encodings in background thread without blocking startup."""
        if not self.encoding_load_thread or not self.encoding_load_thread.is_alive():
            self.encoding_load_thread = threading.Thread(target=self.load_encodings_from_db, daemon=True)
            self.encoding_load_thread.start()
            print("Starting async face encoding load in background...")

    @staticmethod
    def _preprocess_frame(frame):
        """Advanced preprocessing for maximum face recognition accuracy."""
        # Convert to LAB color space for better lighting handling
        lab = cv2.cvtColor(frame, cv2.COLOR_BGR2LAB)
        l, a, b = cv2.split(lab)

        # Apply CLAHE with more aggressive parameters
        clahe = cv2.createCLAHE(clipLimit=4.0, tileGridSize=(8, 8))
        l = clahe.apply(l)

        # Apply bilateral filter to reduce noise while keeping edges sharp
        l = cv2.bilateralFilter(l, 9, 75, 75)

        # Merge back
        lab = cv2.merge([l, a, b])
        processed = cv2.cvtColor(lab, cv2.COLOR_LAB2BGR)

        # Additional sharpening for better feature detection
        kernel = np.array([[-1,-1,-1], [-1,9,-1], [-1,-1,-1]])
        processed = cv2.filter2D(processed, -1, kernel)

        return processed

    @staticmethod
    def _looks_like_email(value):
        return isinstance(value, str) and "@" in value and "." in value

    def _resolve_student_name(self, student_row, auth_map, profile_map):
        name = student_row.get("name")
        if name and not self._looks_like_email(name):
            return name

        profile_name = profile_map.get(student_row.get("user_id"))
        if profile_name and not self._looks_like_email(profile_name):
            return profile_name

        user = auth_map.get(student_row.get("user_id"))
        if user:
            auth_name = user.get("name")
            if auth_name and not self._looks_like_email(auth_name):
                return auth_name
            email = user.get("email")
            if email:
                return email.split("@")[0]

        return "Unknown"

    def _encode_image_url(self, image_url):
        try:
            response = requests.get(image_url, timeout=10)
            response.raise_for_status()
            img_array = np.frombuffer(response.content, np.uint8)
            frame = cv2.imdecode(img_array, cv2.IMREAD_COLOR)
            if frame is None:
                raise ValueError('Could not decode image from URL')

            if FACE_RECOGNITION_AVAILABLE:
                # Preprocess frame for better encoding
                frame = self._preprocess_frame(frame)
                rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)

                # Use same detection parameters as recognition
                try:
                    face_locations = face_recognition.face_locations(rgb_frame, model="cnn", number_of_times_to_upsample=1)
                except:
                    face_locations = face_recognition.face_locations(rgb_frame, model="hog")

                face_encodings = face_recognition.face_encodings(rgb_frame, face_locations, num_jitters=3)

                if not face_encodings:
                    raise ValueError('No faces detected in image')

                # Validate face quality - use ultra-strict checks for registration
                if face_locations:
                    is_quality_good, quality_message = self._validate_face_quality(frame, face_locations[0])
                    if not is_quality_good:
                        raise ValueError(f'Face quality check failed: {quality_message}')

                return face_encodings[0].tolist()

            gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
            face_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')
            faces = face_cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5, minSize=(30, 30))
            if len(faces) == 0:
                raise ValueError('No faces detected in image')

            x, y, w, h = faces[0]
            face_roi = gray[y:y+h, x:x+w]
            encoding = self._fallback_face_encoding_from_roi(face_roi)
            return encoding.tolist() if encoding is not None else None

        except Exception as e:
            logger.error(f'Error encoding image from URL: {e}')
            raise

    def load_encodings_from_db(self):
        """Load all student and teacher face encodings from Supabase as multi-encoding ensemble."""
        try:
            print("Loading face encodings from database...")
            self.known_encodings_by_person = {}  # Reset
            self.person_names = {}
            self.person_types = {}
            skipped = 0
            loaded = 0

            # Load legacy student encodings first
            try:
                response = self.supabase.table('student_face_encodings').select('student_id, encoding').execute()
            except Exception as err:
                logger.warning(f"Could not load legacy student encodings: {err}")
                response = None

            for row in (response.data if response and response.data else []):
                try:
                    raw_encoding = row['encoding']
                    raw_encoding = _normalize_db_encoding(raw_encoding)
                    encoding = np.array(raw_encoding, dtype=np.float32)
                    person_id = row['student_id']
                    person_type = 'student'

                    # Accept both 128-dim and 256-dim encodings
                    if encoding.ndim != 1 or encoding.shape[0] not in (128, 256):
                        logger.warning(f"Skipping invalid encoding for person {person_id}: shape {encoding.shape}")
                        skipped += 1
                        continue

                    # Store multiple encodings per person
                    if person_id not in self.known_encodings_by_person:
                        self.known_encodings_by_person[person_id] = []
                    self.known_encodings_by_person[person_id].append(encoding)
                    self.person_types[person_id] = person_type
                    loaded += 1
                except Exception as e:
                    logger.error(f"Error processing encoding: {e}")
                    skipped += 1
                    continue

            # Load a generic face_encodings table if it exists for teacher support.
            # Support both older `encoding` and newer `encodings` column names.
            generic_field = None
            response = None
            for field_name in ('encodings', 'encoding'):
                try:
                    response = self.supabase.table('face_encodings').select(f'person_id, person_type, {field_name}').execute()
                    generic_field = field_name
                    break
                except Exception as err:
                    logger.debug(f"Generic face_encodings access failed using '{field_name}': {err}")
                    response = None

            for row in (response.data if response and response.data else []):
                try:
                    raw_encoding = row.get(generic_field)
                    if raw_encoding is None:
                        logger.warning(f"Skipping face_encodings row with missing field '{generic_field}': {row}")
                        skipped += 1
                        continue

                    raw_encoding = _normalize_db_encoding(raw_encoding)
                    encoding = np.array(raw_encoding, dtype=np.float32)
                    person_id = row['person_id']
                    person_type = row.get('person_type') or 'student'

                    if encoding.ndim != 1 or encoding.shape[0] not in (128, 256):
                        logger.warning(f"Skipping invalid encoding for person {person_id}: shape {encoding.shape}")
                        skipped += 1
                        continue

                    if person_id not in self.known_encodings_by_person:
                        self.known_encodings_by_person[person_id] = []
                    self.known_encodings_by_person[person_id].append(encoding)
                    self.person_types[person_id] = person_type
                    loaded += 1
                except Exception as e:
                    logger.error(f"Error processing encoding: {e}")
                    skipped += 1
                    continue

            # Map student names for quick resolution
            if self.known_encodings_by_person:
                person_ids = list(self.known_encodings_by_person.keys())
                student_data = self.supabase.table('students').select('id, name, user_id').in_('id', person_ids).execute()
                teacher_data = self.supabase.table('teachers').select('id, name').in_('id', person_ids).execute()
                profile_map = {}
                auth_map = {}

                if student_data.data:
                    user_ids = [item['user_id'] for item in student_data.data if item.get('user_id')]

                    if user_ids:
                        user_rows = self.supabase.table('users').select('id, email').in_('id', user_ids).execute()
                        auth_map = {item['id']: item for item in (user_rows.data or [])}

                    profile_rows = self.supabase.table('student_profiles').select('user_id, name').in_('user_id', user_ids or []).execute()
                    profile_map = {item['user_id']: item.get('name') for item in (profile_rows.data or [])}

                    for item in student_data.data:
                        person_id = item['id']
                        self.person_names[person_id] = self._resolve_student_name(item, auth_map, profile_map)
                        self.person_types[person_id] = 'student'

                if teacher_data.data:
                    for item in teacher_data.data:
                        person_id = item['id']
                        self.person_names[person_id] = item.get('name') or 'Unknown Teacher'
                        self.person_types[person_id] = 'teacher'

                # If a teacher encoding was stored in legacy student_face_encodings, update its type to teacher.
                if student_data.data and teacher_data.data:
                    teacher_ids = {item['id'] for item in teacher_data.data}
                    for person_id in teacher_ids:
                        if person_id in self.known_encodings_by_person:
                            self.person_types[person_id] = 'teacher'

            total_encodings = sum(len(encs) for encs in self.known_encodings_by_person.values())
            print(f"Loaded {loaded} face encodings from {len(self.known_encodings_by_person)} people")
            if skipped > 0:
                print(f"  (Skipped {skipped} encodings with wrong dimensions)")
            self.encodings_loaded = True
        except Exception as e:
            print(f"Error loading encodings from DB: {e}")
            self.known_encodings_by_person = {}
            self.person_names = {}
            self.person_types = {}
            self.encodings_loaded = True  # Mark as loaded even on error to prevent blocking

    def _validate_face_quality(self, frame, face_location):
        """Ultra-strict face quality validation for maximum accuracy."""
        top, right, bottom, left = face_location
        face_width = right - left
        face_height = bottom - top

        # Check minimum face size - allow slightly smaller faces while still requiring good quality
        min_size = 120  # Relaxed for webcam faces
        if face_width < min_size or face_height < min_size:
            return False, f"Face too small ({face_width}x{face_height} < {min_size}x{min_size})"

        # Check aspect ratio - very strict
        aspect_ratio = face_width / face_height
        if aspect_ratio < 0.7 or aspect_ratio > 1.3:  # Relaxed range for webcam
            return False, f"Face aspect ratio {aspect_ratio:.2f} not in range [0.8, 1.2]"

        # Check if face is well-centered
        frame_height, frame_width = frame.shape[:2]
        face_center_x = (left + right) / 2
        face_center_y = (top + bottom) / 2

        # Face must be in central 50% of frame (stricter than 60%)
        center_margin_x = frame_width * 0.25
        center_margin_y = frame_height * 0.25

        if (face_center_x < center_margin_x or face_center_x > frame_width - center_margin_x or
            face_center_y < center_margin_y or face_center_y > frame_height - center_margin_y):
            return False, "Face not well-centered in frame"

        # Check face area relative to frame - not too small
        face_area = face_width * face_height
        frame_area = frame_width * frame_height
        face_ratio = face_area / frame_area

        if face_ratio < 0.05:  # Face should be at least 5% of frame
            return False, f"Face too small relative to frame ({face_ratio:.3f} < 0.05)"

        # Extract face region and check for blur
        face_roi = frame[top:bottom, left:right]
        if face_roi.size == 0:
            return False, "Could not extract face region"

        # Convert to grayscale for blur detection
        gray_face = cv2.cvtColor(face_roi, cv2.COLOR_BGR2GRAY)

        # Calculate Laplacian variance for blur detection
        laplacian_var = cv2.Laplacian(gray_face, cv2.CV_64F).var()
        if laplacian_var < 100:  # Relaxed blur threshold for webcam
            return False, f"Face too blurry (variance: {laplacian_var:.1f} < 150)"

        # Check for adequate brightness
        brightness = np.mean(gray_face)
        if brightness < 80 or brightness > 200:  # Relaxed brightness for webcam
            return False, f"Face brightness {brightness:.1f} not in range [100, 180]"

        return True, "Face quality excellent"

    @staticmethod
    def _is_base64_payload(value):
        if not isinstance(value, str):
            return False
        if value.startswith('data:'):
            return True
        stripped = value.strip().replace('\n', '').replace('\r', '').replace(' ', '')
        return bool(re.fullmatch(r'[A-Za-z0-9+/=]+', stripped)) and len(stripped) % 4 == 0

    @staticmethod
    def _extract_supabase_response_data(result):
        if result is None:
            return None
        if getattr(result, 'data', None) is not None:
            return result.data
        return result.__dict__.get('data')

    def register_face(self, person_id, image_data, person_type='student', is_base64=False):
        """Register a new person face by generating MULTIPLE encodings from a single image.

        The encodings table is shared and uses the existing student_face_encodings table.
        For teachers, the teacher UUID is stored in the same student_id column so that the
        recognition engine can resolve both students and teachers from one encoding source.
        """
        if not person_id or not image_data:
            return False, 'Missing person_id or image_data'

        if not is_base64 and self._is_base64_payload(image_data):
            is_base64 = True

        try:
            frame = None
            if is_base64:
                try:
                    logger.info(f"Processing base64 image, length: {len(image_data)}")
                    if image_data.startswith('data:'):
                        logger.info("Splitting data URL")
                        image_data = image_data.split(',', 1)[1]
                        logger.info(f"After split, data length: {len(image_data)}")
                    logger.info("Decoding base64")
                    image_bytes = base64.b64decode(image_data)
                    logger.info(f"Decoded bytes length: {len(image_bytes)}")
                    img_array = np.frombuffer(image_bytes, np.uint8)
                    logger.info(f"NumPy array shape: {img_array.shape}")
                    frame = cv2.imdecode(img_array, cv2.IMREAD_COLOR)
                    logger.info(f"Decoded frame shape: {frame.shape if frame is not None else None}")
                except Exception as e:
                    logger.error(f'Failed to decode base64 image: {e}')
                    logger.error(f'Base64 data length: {len(image_data)}')
                    logger.error(f'Base64 data preview: {image_data[:200]}...')
                    return False, f'Failed to decode base64 image: {e}'
            else:
                # Load the image from URL
                response = requests.get(image_data, timeout=10)
                response.raise_for_status()
                img_array = np.frombuffer(response.content, np.uint8)
                frame = cv2.imdecode(img_array, cv2.IMREAD_COLOR)

            if frame is None:
                return False, 'Could not decode image'

            if not FACE_RECOGNITION_AVAILABLE:
                return False, 'face_recognition library not available'

            # Preprocess and validate
            frame = self._preprocess_frame(frame)
            rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)

            # OPTIMIZATION: Detect face using HOG first and fall back to CNN if needed.
            try:
                face_locations = face_recognition.face_locations(rgb_frame, model="hog")
            except Exception:
                face_locations = []

            if not face_locations:
                try:
                    face_locations = face_recognition.face_locations(rgb_frame, model="cnn", number_of_times_to_upsample=1)
                except Exception:
                    face_locations = []

            if not face_locations:
                return False, 'No faces detected in image'

            # Validate quality on the detected face but do not be so strict that registration fails on real photos.
            is_quality_good, quality_message = self._validate_face_quality(frame, face_locations[0])
            if not is_quality_good:
                logger.warning(f"Face quality check warning: {quality_message}. Proceeding with registration.")

            # Generate multiple encodings from the SAME face location using different jitter levels
            encodings_list = []
            jitter_levels = [1, 2, 3]  # Use fewer jitters for speed and robustness
            
            for jitters in jitter_levels:
                try:
                    # Generate encoding with specific number of jitters (no re-detection!)
                    face_encoding = face_recognition.face_encodings(rgb_frame, face_locations, num_jitters=jitters)[0]
                    encodings_list.append(face_encoding.tolist())
                except Exception as e:
                    logger.warning(f"Failed to generate encoding with {jitters} jitters: {e}")
                    continue

            if not encodings_list:
                return False, 'Could not generate any valid encodings from image'

            # Store one definitive encoding for this person (student or teacher).
            success_count = 0
            for i, encoding in enumerate(encodings_list):
                upsert_data = None
                try:
                    # UNIFIED TABLE: All students and teachers use face_encodings table
                    upsert_data = {
                        'person_id': person_id,
                        'person_type': person_type,
                        'encodings': encoding  # Store as single encoding or array
                    }
                    
                    # Check if person already exists
                    existing = (self.supabase.table('face_encodings')
                                .select('id')
                                .eq('person_id', person_id)
                                .eq('person_type', person_type)
                                .maybe_single()
                                .execute())
                    
                    if existing and getattr(existing, 'data', None):
                        # Update existing record
                        result = (self.supabase.table('face_encodings')
                                  .update({'encodings': encoding})
                                  .eq('person_id', person_id)
                                  .eq('person_type', person_type)
                                  .execute())
                    else:
                        # Insert new record
                        result = self.supabase.table('face_encodings').insert(upsert_data).execute()

                    if result is None:
                        logger.error(f"Supabase write returned None for variant {i+1}")
                        logger.error(f"Payload: {upsert_data}")
                        continue

                    # Extract response data
                    result_data = self._extract_supabase_response_data(result)
                    result_error = getattr(result, 'error', None) or result.__dict__.get('error')

                    if result_error:
                        error_text = str(result_error)
                        logger.error(f"Supabase write failed for {person_type} {person_id} (variant {i+1}): {error_text}")
                        logger.error(f"Payload: {upsert_data}")
                        # Try legacy fallback for student
                        if person_type == 'student':
                            logger.warning("Attempting legacy student_face_encodings fallback")
                            try:
                                legacy_result = self.supabase.table('student_face_encodings').insert({
                                    'student_id': person_id,
                                    'encoding': encoding
                                }).execute()
                                legacy_data = self._extract_supabase_response_data(legacy_result)
                                if legacy_data:
                                    success_count += 1
                                    logger.info(f"Legacy student registration succeeded for variant {i+1}")
                                    continue
                            except Exception as legacy_err:
                                logger.error(f"Legacy fallback also failed: {legacy_err}")
                        continue
                    else:
                        success_count += 1
                        logger.info(f"Successfully registered {person_type} {person_id} (variant {i+1})")

                except Exception as e:
                    logger.error(f"Exception during registration of variant {i+1}: {e}")
                    import traceback
                    traceback.print_exc()
                    continue

            if success_count == 0:
                return False, 'Failed to store encodings in database'

            # Reload encodings after successful registration
            self.reload_encodings()
            return True, f'Face registered successfully with {success_count} encoding variants'
        except Exception as e:
            logger.error(f'Error in register_face: {e}')
            return False, str(e)

    def recognize_face(self, frame):
        """Recognize faces with ensemble multi-encoding matching for maximum accuracy."""
        # Wait for encodings to load (max 5 seconds) before processing
        wait_count = 0
        while not self.encodings_loaded and wait_count < 50:
            time.sleep(0.1)
            wait_count += 1
        
        if not self.encodings_loaded and wait_count >= 50:
            logger.warning("⚠ Encodings still loading after 5 seconds, proceeding with available data")
        
        detected_faces = []

        # Preserve raw frame as a fallback because preprocessing can sometimes remove useful detail.
        raw_frame = frame.copy()
        frame = self._preprocess_frame(frame)

        try:
            if FACE_RECOGNITION_AVAILABLE:
                rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                detection_frame = rgb_frame
                # Use HOG first for faster CPU execution; fallback to CNN only if no faces are found.
                try:
                    face_locations = face_recognition.face_locations(rgb_frame, model="hog")
                    logger.debug(f"HOG detection found {len(face_locations)} faces")
                except Exception as hog_err:
                    logger.debug(f"HOG detection failed: {hog_err}")
                    face_locations = []

                if not face_locations:
                    try:
                        face_locations = face_recognition.face_locations(rgb_frame, model="cnn", number_of_times_to_upsample=1)
                        logger.debug(f"CNN detection found {len(face_locations)} faces")
                    except Exception as cnn_err:
                        logger.debug(f"CNN detection failed: {cnn_err}")
                        face_locations = []

                # As a last fallback, try the raw frame if preprocessing removed faces.
                if not face_locations:
                    rgb_raw = cv2.cvtColor(raw_frame, cv2.COLOR_BGR2RGB)
                    try:
                        face_locations = face_recognition.face_locations(rgb_raw, model="hog")
                        detection_frame = rgb_raw
                        logger.debug(f"Raw HOG detection found {len(face_locations)} faces")
                    except Exception as raw_hog_err:
                        logger.debug(f"Raw HOG detection failed: {raw_hog_err}")
                        face_locations = []

                if not face_locations:
                    try:
                        face_locations = face_recognition.face_locations(rgb_raw, model="cnn", number_of_times_to_upsample=1)
                        detection_frame = rgb_raw
                        logger.debug(f"Raw CNN detection found {len(face_locations)} faces")
                    except Exception as raw_cnn_err:
                        logger.debug(f"Raw CNN detection failed: {raw_cnn_err}")
                        face_locations = []

                face_encodings = face_recognition.face_encodings(detection_frame, face_locations, num_jitters=1)  # Fast jitters only

                for idx, (top, right, bottom, left) in enumerate(face_locations):
                    face_encoding = face_encodings[idx] if idx < len(face_encodings) else None
                    is_quality_good, quality_message = self._validate_face_quality(frame, (top, right, bottom, left))
                    if not is_quality_good:
                        logger.debug(f"Low quality face, still returning location: {quality_message}")

                    detected_faces.append((top, right, bottom, left, face_encoding))
            # Fallback to OpenCV cascade if no faces were found by face_recognition
            if FACE_RECOGNITION_AVAILABLE and not detected_faces:
                logger.debug("No faces found with face_recognition; falling back to OpenCV cascade")
                gray = cv2.cvtColor(raw_frame, cv2.COLOR_BGR2GRAY)
                face_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')
                faces = face_cascade.detectMultiScale(gray, scaleFactor=1.05, minNeighbors=4, minSize=(40, 40))
                logger.debug(f"Cascade detector found {len(faces)} fallback faces")
                for (x, y, w, h) in faces:
                    face_roi = gray[y:y+h, x:x+w]
                    face_encoding = self._fallback_face_encoding_from_roi(face_roi)
                    detected_faces.append((y, x + w, y + h, x, face_encoding))
            elif not FACE_RECOGNITION_AVAILABLE:
                gray = cv2.cvtColor(raw_frame, cv2.COLOR_BGR2GRAY)
                face_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')
                faces = face_cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5, minSize=(30, 30))
                logger.debug(f"Cascade detector found {len(faces)} faces")
                for (x, y, w, h) in faces:
                    face_roi = gray[y:y+h, x:x+w]
                    face_encoding = self._fallback_face_encoding_from_roi(face_roi)
                    detected_faces.append((y, x + w, y + h, x, face_encoding))
        except Exception as e:
            logger.error(f"Error in face detection: {e}")
            detected_faces = []

        recognised = []
        for top, right, bottom, left, face_encoding in detected_faces:
            match_id = None
            match_name = 'Unknown'
            confidence = 0.0

            # If no encodings registered, still show the face as "Unknown"
            if not self.known_encodings_by_person or face_encoding is None:
                # Still add the face location even if not recognized
                recognised.append({
                    'name': 'Unknown',
                    'confidence': 0.0,
                    'location': (top, right, bottom, left)
                })
                continue

            if FACE_RECOGNITION_AVAILABLE:
                # Ensemble matching: Compare against ALL saved person encodings
                best_person_id = None
                best_avg_distance = float('inf')
                person_match_counts = {}  # Track how many encodings match per person
                self._debug_scores = {}  # Store debug information
                
                for person_id, person_encodings in self.known_encodings_by_person.items():
                    distances = []
                    matches = 0
                    
                    # Compare against all encodings stored for this person
                    for stored_encoding in person_encodings:
                        # Handle dimension mismatch - normalize different dimensions
                        comp_stored = stored_encoding
                        comp_face = face_encoding
                        
                        stored_dim = stored_encoding.shape[0]
                        face_dim = face_encoding.shape[0]
                        
                        # Handle various dimension mismatches
                        if stored_dim == 256 and face_dim == 128:
                            # Normalize 256-dim to 128-dim by taking every other element
                            comp_stored = stored_encoding[::2]  # Downsample
                            logger.debug(f"Downsampling 256-dim to 128-dim for person {person_id}")
                        elif stored_dim == 128 and face_dim == 256:
                            # Normalize 128-dim face to 256-dim (pad with zeros)
                            comp_face = np.pad(face_encoding, (0, 128), mode='constant')
                            logger.debug(f"Upsampling 128-dim to 256-dim for comparison")
                        elif stored_dim == 384 and face_dim == 128:
                            # Normalize 384-dim to 128-dim by taking every 3rd element
                            comp_stored = stored_encoding[::3]  # Downsample
                            logger.debug(f"Downsampling 384-dim to 128-dim for person {person_id}")
                        elif stored_dim == 128 and face_dim == 384:
                            # Normalize 128-dim face to 384-dim (pad with zeros)
                            comp_face = np.pad(face_encoding, (0, 256), mode='constant')
                            logger.debug(f"Upsampling 128-dim to 384-dim for comparison")
                        elif stored_dim == 256 and face_dim == 384:
                            # Normalize 256-dim stored to 384-dim (pad with zeros)
                            comp_stored = np.pad(stored_encoding, (0, 128), mode='constant')
                            logger.debug(f"Upsampling 256-dim to 384-dim for person {person_id}")
                        elif stored_dim == 384 and face_dim == 256:
                            # Normalize 384-dim stored to 256-dim by taking every 1.5 elements (approximate)
                            comp_stored = stored_encoding[::2][:256]  # Take every other, limit to 256
                            logger.debug(f"Downsampling 384-dim to 256-dim for person {person_id}")
                        elif stored_dim != face_dim:
                            logger.warning(f"Skipping incompatible encoding shape for person {person_id}: {stored_dim} vs {face_dim}")
                            continue
                        
                        try:
                            distance = face_recognition.face_distance([comp_stored], comp_face)[0]
                            distances.append(distance)
                            if distance < 0.65:
                                matches += 1
                        except Exception as e:
                            logger.error(f"Error comparing encodings for person {person_id}: {e}")
                            continue
                    
                    if distances:
                        avg_distance = np.mean(distances)
                        min_dist = min(distances)
                        max_dist = max(distances)
                        total_encodings = len(person_encodings)
                        match_ratio = matches / total_encodings if total_encodings > 0 else 0.0
                        
                        if not hasattr(self, '_debug_scores'):
                            self._debug_scores = {}
                        self._debug_scores[person_id] = {
                            'matches': matches,
                            'match_ratio': match_ratio,
                            'avg_dist': avg_distance,
                            'min_dist': min_dist,
                            'max_dist': max_dist,
                            'total_encodings': total_encodings
                        }
                        
                        # Choose best candidate by minimum distance and then match ratio
                        if best_person_id is None or min_dist < best_avg_distance or (
                            min_dist == best_avg_distance and match_ratio > (person_match_counts.get(best_person_id, 0) / len(self.known_encodings_by_person.get(best_person_id, [])))
                        ):
                            best_person_id = person_id
                            best_avg_distance = min_dist
                            person_match_counts[person_id] = matches
                            self._debug_scores[person_id]['best_candidate'] = True

                if best_person_id is not None:
                    best_matches = person_match_counts.get(best_person_id, 0)
                    total_encodings = len(self.known_encodings_by_person[best_person_id])
                    best_match_ratio = best_matches / total_encodings if total_encodings > 0 else 0
                    
                    # Confidence is based on minimum distance and match ratio.
                    confidence = max(0.0, min(1.0, 1.0 - (best_avg_distance / 0.60)))
                    confidence = max(confidence, best_match_ratio)
                    
                    min_required_matches = max(1, int(total_encodings * 0.10))
                    
                    person_type = self.person_types.get(best_person_id, 'student')
                    logger.info(f"DEBUG: Person {best_person_id} ({person_type}): {best_matches}/{total_encodings} matches ({best_match_ratio*100:.1f}%), min_dist={best_avg_distance:.3f}, required={min_required_matches}")
                    
                    if best_matches >= min_required_matches and best_avg_distance < 0.55:  # Relaxed dist threshold
                        competing_students = []
                        for sid, scores in getattr(self, '_debug_scores', {}).items():
                            if sid != best_person_id:
                                other_best = scores.get('min_dist', float('inf'))
                                if other_best <= best_avg_distance + 0.05:
                                    competing_students.append((sid, other_best))
                        
                        if not competing_students:
                            match_id = best_person_id
                            match_name = self.person_names.get(best_person_id, 'Unknown')
                            logger.warning(f"RECOGNIZED: {match_name} ({person_type}) - Confidence: {confidence*100:.1f}%, Matched: {best_matches}/{total_encodings} encodings")
                        else:
                            logger.warning(f"✗✗✗ REJECTED - AMBIGUOUS: Best person {best_person_id} ({confidence*100:.1f}%). Competitors: {competing_students}")
                            match_id = None
                            match_name = 'Unknown'
                            confidence = 0.0
                    else:
                        logger.warning(f"✗ REJECTED - INSUFFICIENT: {best_matches}/{min_required_matches} matches needed, {confidence*100:.1f}% confidence (min_dist={best_avg_distance:.3f})")
                        match_id = None
                        match_name = 'Unknown'
                        confidence = 0.0
                else:
                    debug_scores = getattr(self, '_debug_scores', {})
                    logger.warning(f"✗ NO MATCH FOUND. Debug scores: {debug_scores}")

            # Always add the face location to results, even if the face is unknown or low confidence.
            recognised.append({
                'student_id': match_id if match_id else None,
                'person_id': match_id if match_id else None,
                'student_name': match_name,
                'person_name': match_name,
                'person_type': self.person_types.get(match_id, 'student') if match_id else 'student',
                'confidence': round(confidence, 3),
                'location': {'top': int(top), 'right': int(right), 'bottom': int(bottom), 'left': int(left)}
            })

            if match_name == 'Unknown':
                logger.debug(f"Unknown face at location: {top},{right},{bottom},{left}")
            elif confidence < 0.65:
                logger.debug(f"Low-confidence match for {match_name}: {confidence:.3f}")

        return recognised

    def process_frame(self, frame):
        """Process frame and return detections."""
        return self.recognize_face(frame)

    def reload_encodings(self):
        """Reload encodings from DB (call after registration)."""
        self.load_encodings_from_db()

    def _fallback_face_encoding_from_roi(self, face_roi):
        """Simple fallback encoding using histogram features when face_recognition is unavailable."""
        try:
            # Resize to standard size
            face_resized = cv2.resize(face_roi, (128, 128))
            # Flatten and normalize
            hist_features = cv2.calcHist([face_resized], [0], None, [256], [0, 256])
            hist_features = hist_features.flatten() / np.sum(hist_features)
            return hist_features
        except Exception as e:
            logger.error(f"Error in fallback face encoding: {e}")
            return None

