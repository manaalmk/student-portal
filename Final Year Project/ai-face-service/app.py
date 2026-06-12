from flask import Flask, jsonify, Response, request
from flask_cors import CORS
import cv2
import threading
import time
import numpy as np
from datetime import datetime
import logging

from face_recognition_service_new import FaceRecognitionService
from timetable_service import TimetableService
from attendance_service import AttendanceService
from config import PORT

app = Flask(__name__)
CORS(app)

logging.basicConfig(level=logging.INFO,
                    format='%(asctime)s [%(levelname)s] %(message)s')

# Services
face_service = FaceRecognitionService()
timetable_service = TimetableService()
attendance_service = AttendanceService()

# Globals
cap = None
stop_event = threading.Event()

latest_frame = None
latest_detections = []

frame_lock = threading.Lock()
detection_lock = threading.Lock()


# ---------------- CAMERA THREAD ---------------- #
def camera_loop():
    global latest_frame, cap

    print("[CAMERA] Camera thread started")

    while not stop_event.is_set():
        if cap is None or not cap.isOpened():
            time.sleep(0.05)
            continue

        try:
            ret, frame = cap.read()
            if ret and frame is not None:
                with frame_lock:
                    latest_frame = frame.copy()
        except Exception as e:
            print("[CAMERA ERROR]", e)

        time.sleep(0.005)

    print("[CAMERA] Camera thread stopped")


# ---------------- DETECTION THREAD ---------------- #
def detection_loop():
    global latest_detections

    print("[DETECTION] Detection thread started")

    marked_students = set()
    marked_teachers = set()
    frame_count = 0

    while not stop_event.is_set():
        frame = None

        with frame_lock:
            if latest_frame is not None:
                frame = latest_frame.copy()

        if frame is None:
            time.sleep(0.02)
            continue

        frame_count += 1
        if frame_count % 3 != 0:
            time.sleep(0.01)
            continue

        try:
            h, w = frame.shape[:2]
            small_w, small_h = 320, 240
            small_frame = cv2.resize(frame, (small_w, small_h))

            detections = face_service.process_frame(small_frame)
            fixed = []

            scale_x = w / small_w
            scale_y = h / small_h

            for d in detections:
                loc = d.get("location", {})
                name = d.get("person_name") or "Unknown"
                conf = d.get("confidence", 0.4)
                person_id = d.get("person_id")
                person_type = d.get("person_type", "student")

                if loc:
                    loc = {
                        "top": int(loc.get("top", 0) * scale_y),
                        "right": int(loc.get("right", 0) * scale_x),
                        "bottom": int(loc.get("bottom", 0) * scale_y),
                        "left": int(loc.get("left", 0) * scale_x)
                    }

                fixed.append({
                    "person_name": name,
                    "confidence": conf,
                    "location": loc
                })

                # Attendance marking
                if name != "Unknown" and conf >= 0.5:
                    date_str = datetime.now().strftime('%Y-%m-%d')
                    time_str = datetime.now().strftime('%H:%M:%S')

                    marked_set = marked_students if person_type == "student" else marked_teachers

                    if person_type == "student":
                        current_period = timetable_service.get_current_period()
                    else:
                        current_period = timetable_service.get_current_period(person_id)

                    if current_period:
                        key = f"{name}_{date_str}_{current_period['period']}"
                        if key not in marked_set:
                            kwargs = {
                                "date": date_str,
                                "time_value": time_str,
                                "person_type": person_type
                            }

                            if person_type == "student":
                                kwargs["student_id"] = person_id
                            else:
                                kwargs["teacher_id"] = person_id

                            attendance_service.mark_attendance(
                                name,
                                current_period['subject'],
                                current_period['period'],
                                **kwargs
                            )
                            marked_set.add(key)

            with detection_lock:
                latest_detections = fixed

        except Exception as e:
            print("[DETECTION ERROR]", e)

        time.sleep(0.05)

    print("[DETECTION] Detection thread stopped")


# ---------------- STREAM ---------------- #
def generate_frames():
    while True:
        frame = None

        with frame_lock:
            if latest_frame is not None:
                frame = latest_frame.copy()

        if frame is None:
            frame = np.zeros((480, 640, 3), dtype=np.uint8)
            cv2.putText(frame, "Waiting for camera...", (140, 240),
                        cv2.FONT_HERSHEY_SIMPLEX, 1, (255, 255, 255), 2)

        with detection_lock:
            detections = latest_detections.copy()

        for d in detections:
            loc = d.get("location", {})
            name = d.get("person_name")
            conf = d.get("confidence", 0.0)

            if loc:
                color = (0, 255, 0) if name != "Unknown" else (0, 0, 255)

                cv2.rectangle(frame,
                              (loc["left"], loc["top"]),
                              (loc["right"], loc["bottom"]),
                              color, 2)

                cv2.putText(frame,
                            f"{name} ({conf:.2f})",
                            (loc["left"], max(30, loc["top"] - 10)),
                            cv2.FONT_HERSHEY_SIMPLEX,
                            0.7, color, 2)

        ret, buffer = cv2.imencode('.jpg', frame,
                                   [int(cv2.IMWRITE_JPEG_QUALITY), 85])

        if not ret:
            continue

        yield (b'--frame\r\n'
               b'Content-Type: image/jpeg\r\n\r\n' +
               buffer.tobytes() +
               b'\r\n')

        time.sleep(0.04)


# ---------------- ROUTES ---------------- #
@app.route('/video_feed')
def video_feed():
    return Response(generate_frames(),
                    mimetype='multipart/x-mixed-replace; boundary=frame')


@app.route('/detections')
def detections():
    with detection_lock:
        return jsonify({
            "detections": latest_detections,
            "timestamp": datetime.now().isoformat()
        })


@app.route('/start-attendance', methods=['POST'])
def start():
    global cap, latest_frame, latest_detections

    if cap is not None and cap.isOpened():
        return jsonify({"message": "Camera already running", "status": "ready"}), 200

    print("[CAMERA] Attempting to initialize camera...")

    try:
        latest_frame = None
        latest_detections = []
        stop_event.clear()

        backends = []
        if hasattr(cv2, 'CAP_DSHOW'):
            backends.append(("CAP_DSHOW", cv2.CAP_DSHOW))
        if hasattr(cv2, 'CAP_MSMF'):
            backends.append(("CAP_MSMF", cv2.CAP_MSMF))
        backends.append(("DEFAULT", None))

        camera_opened = False
        cap = None

        for backend_name, backend in backends:
            print(f"[CAMERA] Trying {backend_name}")

            if cap is not None:
                cap.release()
                cap = None

            cap = cv2.VideoCapture(0) if backend is None else cv2.VideoCapture(0, backend)
            time.sleep(2)

            if not cap.isOpened():
                continue

            cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
            cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
            cap.set(cv2.CAP_PROP_FPS, 30)

            try:
                cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)
            except:
                pass

            frame = None
            for _ in range(10):
                ret, test_frame = cap.read()
                if ret and test_frame is not None and test_frame.size > 0:
                    frame = test_frame
                    break
                time.sleep(0.2)

            if frame is None:
                cap.release()
                cap = None
                continue

            latest_frame = frame.copy()
            camera_opened = True
            print(f"[CAMERA] Opened successfully using {backend_name}")
            break

        if not camera_opened or cap is None:
            return jsonify({
                "error": "Unable to open camera. Ensure no other app is using it and Windows camera permission is enabled."
            }), 500

        threading.Thread(target=camera_loop, daemon=True, name="CameraThread").start()
        threading.Thread(target=detection_loop, daemon=True, name="DetectionThread").start()

        return jsonify({
            "message": "Camera started successfully",
            "status": "ready"
        }), 200

    except Exception as e:
        print("[CAMERA EXCEPTION]", e)

        stop_event.set()

        if cap is not None:
            try:
                cap.release()
            except:
                pass
            cap = None

        return jsonify({"error": str(e)}), 500


@app.route('/stop-attendance', methods=['POST'])
def stop():
    global cap, latest_frame, latest_detections

    stop_event.set()

    if cap is not None:
        try:
            if cap.isOpened():
                cap.release()
        except Exception:
            pass

    cap = None

    with frame_lock:
        latest_frame = None

    with detection_lock:
        latest_detections = []

    return jsonify({"message": "Stopped successfully"})


@app.route('/health')
def health():
    return jsonify({"status": "ok"})


@app.route('/camera-diagnostic')
def camera_diagnostic():
    diagnostics = {"status": "failed", "issues": []}

    try:
        test_cap = cv2.VideoCapture(0)

        if not test_cap.isOpened():
            diagnostics["issues"].append("Camera device not found or already in use")
            return jsonify(diagnostics), 503

        ret, frame = test_cap.read()

        if not ret or frame is None:
            diagnostics["issues"].append("Camera opened but cannot read frames")
            test_cap.release()
            return jsonify(diagnostics), 503

        h, w = frame.shape[:2]

        diagnostics["status"] = "ok"
        diagnostics["frame_resolution"] = f"{w}x{h}"
        diagnostics["frame_shape"] = str(frame.shape)

        test_cap.release()
        return jsonify(diagnostics), 200

    except Exception as e:
        diagnostics["issues"].append(str(e))
        return jsonify(diagnostics), 503


@app.route('/register-face', methods=['POST'])
@app.route('/api/register-face', methods=['POST'])
def register_face():
    try:
        data = request.get_json(force=True, silent=True) or {}

        student_id = data.get('student_id')
        teacher_id = data.get('teacher_id')
        image_data = data.get('image') or data.get('image_url')
        person_type = data.get('person_type', 'student')
        person_id = teacher_id or student_id

        if not person_id:
            return jsonify({'success': False, 'error': 'Missing person_id'}), 400

        if not image_data:
            return jsonify({'success': False, 'error': 'Missing image'}), 400

        is_base64 = isinstance(image_data, str) and (
            image_data.startswith('data:') or ',' in image_data
        )

        success, message = face_service.register_face(
            person_id,
            image_data,
            person_type=person_type,
            is_base64=is_base64
        )

        if not success:
            return jsonify({'success': False, 'error': message}), 400

        return jsonify({
            'success': True,
            'message': f'Face registered for {person_id}'
        })

    except Exception as exc:
        return jsonify({'success': False, 'error': str(exc)}), 500


if __name__ == '__main__':
    print("\n[DEBUG] Registered Routes:")
    for rule in app.url_map.iter_rules():
        print(f"{rule.rule} -> {rule.endpoint}")

    app.run(
        host='0.0.0.0',
        port=PORT,
        debug=False,
        threaded=True
    )
