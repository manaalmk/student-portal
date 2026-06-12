import os
import cv2
import numpy as np
import requests
import base64
from config import DATASET_FOLDER

class FaceRecognitionService:
    def __init__(self):
        self.known_face_encodings = []
        self.known_face_names = []  # Stores student IDs (UUIDs)
        self.student_id_to_name = {}  # Maps student ID to name
        # Use FASTER cascade parameters
        self.face_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')
        self.load_known_faces()
        self.load_student_names()

    def load_student_names(self):
        """Load mapping of student IDs to names from database."""
        try:
            from supabase import create_client
            from config import SUPABASE_URL, SUPABASE_SERVICE_KEY
            
            supabase = create_client(SUPABASE_URL, SUPABASE_SERVICE_KEY)
            students = supabase.table('students').select('id, name').execute()
            
            if students.data:
                for student in students.data:
                    self.student_id_to_name[student['id']] = student['name']
                print(f"✓ Loaded {len(self.student_id_to_name)} student names from database")
            else:
                print("⚠ No students found in database")
        except Exception as e:
            print(f"⚠ Could not load student names from database: {e}")

    def load_known_faces(self):
        """Load known faces FAST."""
        if not os.path.exists(DATASET_FOLDER):
            print(f"Dataset folder '{DATASET_FOLDER}' not found.")
            return

        for filename in os.listdir(DATASET_FOLDER):
            if filename.endswith(('.jpg', '.jpeg', '.png')):
                image_path = os.path.join(DATASET_FOLDER, filename)
                image = cv2.imread(image_path, cv2.IMREAD_GRAYSCALE)  # Direct grayscale
                if image is not None:
                    faces = self.face_cascade.detectMultiScale(image, 1.1, 4, minSize=(30, 30))  # More relaxed
                    if len(faces) > 0:
                        (x, y, w, h) = faces[0]
                        face_roi = cv2.resize(image[y:y+h, x:x+w], (64, 64)).flatten()  # Larger size for better matching
                        self.known_face_encodings.append(face_roi)
                        name = os.path.splitext(filename)[0]
                        self.known_face_names.append(name)
                        print(f"✓ Loaded: {name}")
                    else:
                        print(f"⚠ No face found in: {filename}")
        print(f"✓ Total faces loaded: {len(self.known_face_encodings)}")

    def recognize_face(self, frame):
        """ULTRA-FAST face recognition using optimized parameters."""
        gray_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        
        # Use FASTER detection parameters for real-time performance
        # scaleFactor: 1.15 (faster - finds fewer but more reliable faces)
        # minNeighbors: 5 (balanced - finds faces reliably without being too strict)
        # minSize: (40, 40) - reasonable minimum size for good detections
        faces = self.face_cascade.detectMultiScale(
            gray_frame,
            scaleFactor=1.15,  # Faster - larger steps between scales
            minNeighbors=5,    # More balanced - better accuracy
            minSize=(40, 40),  # Reasonable minimum size
            maxSize=(800, 800) # Add max size to limit processing
        )
        
        recognized_faces = []
        
        # Limit number of faces to process to prevent slowdown
        if len(faces) > 20:
            # If too many faces detected, use only the largest ones
            faces = sorted(faces, key=lambda f: f[2] * f[3], reverse=True)[:20]

        for (x, y, w, h) in faces:
            # Resize to match training size (64x64)
            face_roi = cv2.resize(gray_frame[y:y+h, x:x+w], (64, 64)).flatten().astype(np.float32)
            best_match = "Unknown"
            best_score = 0.0

            if len(self.known_face_encodings) == 0:
                recognized_faces.append((best_match, (y, x+w, y+h, x), 0.5))
                continue

            for i, known_encoding in enumerate(self.known_face_encodings):
                # More reliable distance calculation
                known_enc_f32 = known_encoding.astype(np.float32)
                distance = np.linalg.norm(face_roi - known_enc_f32)
                
                # Better score calculation: closer distances = higher scores
                # Normalize by expected max distance for 64x64 image
                max_distance = 4096  # Adjusted for 64x64 size
                score = max(0, 1.0 - (distance / max_distance))
                
                if score > best_score:
                    best_score = score
                    best_match = self.known_face_names[i]
            
            # Use best_score as confidence
            final_score = best_score if best_match != "Unknown" else min(0.4, best_score)
            recognized_faces.append((best_match, (y, x+w, y+h, x), final_score))

        return recognized_faces

    def process_frame(self, frame):
        """Process frame ULTRA-FAST."""
        recognized_faces = self.recognize_face(frame)
        detections = []
        for item in recognized_faces:
            if len(item) == 3:
                student_id_or_name, (top, right, bottom, left), confidence = item
            else:
                student_id_or_name, (top, right, bottom, left) = item
                confidence = 0.6
            
            # Look up student name from ID if it's a UUID
            student_name = student_id_or_name
            if student_id_or_name in self.student_id_to_name:
                student_name = self.student_id_to_name[student_id_or_name]
                
            detections.append({
                "name": student_name,
                "student_name": student_name,
                "student_id": student_id_or_name if student_id_or_name != "Unknown" else None,
                "confidence": confidence,
                "location": {
                    "top": int(top),
                    "right": int(right),
                    "bottom": int(bottom),
                    "left": int(left)
                }
            })
        return detections

    def register_face(self, student_id, image_data, is_base64=False):
        """Register a new face by downloading or decoding the image."""
        if not student_id or not image_data:
            return False, 'Missing student_id or image_data'

        try:
            # Ensure dataset folder exists
            if not os.path.exists(DATASET_FOLDER):
                os.makedirs(DATASET_FOLDER)
                print(f"Created dataset folder: {DATASET_FOLDER}")

            frame = None
            
            if is_base64:
                # Handle base64 encoded image data
                try:
                    # Remove data URI prefix if present (e.g., "data:image/jpeg;base64,")
                    if image_data.startswith('data:'):
                        image_data = image_data.split(',')[1]
                    
                    # Decode base64
                    img_bytes = base64.b64decode(image_data)
                    img_array = np.frombuffer(img_bytes, np.uint8)
                    frame = cv2.imdecode(img_array, cv2.IMREAD_COLOR)
                except Exception as e:
                    return False, f'Failed to decode base64 image: {str(e)}'
            else:
                # Handle URL-based image
                try:
                    response = requests.get(image_data, timeout=10)
                    response.raise_for_status()
                    img_array = np.frombuffer(response.content, np.uint8)
                    frame = cv2.imdecode(img_array, cv2.IMREAD_COLOR)
                except Exception as e:
                    return False, f'Failed to download image from URL: {str(e)}'
            
            if frame is None:
                return False, 'Could not decode image'

            # Detect face in image (using relaxed parameters for better detection)
            gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
            faces = self.face_cascade.detectMultiScale(gray, 1.1, 4, minSize=(30, 30))
            
            if len(faces) == 0:
                return False, 'No face detected in the provided image'

            # Save image with student_id as filename
            file_extension = '.jpg'
            file_path = os.path.join(DATASET_FOLDER, f"{student_id}{file_extension}")
            cv2.imwrite(file_path, frame)
            print(f"✓ Saved face image: {file_path}")

            # Extract and encode the face (64x64 to match training size)
            (x, y, w, h) = faces[0]
            face_roi = cv2.resize(gray[y:y+h, x:x+w], (64, 64)).flatten()
            
            # Add to in-memory encodings
            self.known_face_encodings.append(face_roi)
            self.known_face_names.append(student_id)
            
            print(f"✓ Face registered for student: {student_id}")
            return True, f'Face registered successfully for {student_id}'

        except Exception as e:
            import traceback
            traceback.print_exc()
            return False, f'Error registering face: {str(e)}'


