"""
Camera-based face enrollment script.
Captures faces from webcam and registers them for students.
"""
import cv2
import face_recognition
import numpy as np
from supabase import create_client
import time
import base64

url = 'https://pzycxqgqhxixjcstwmlq.supabase.co'
key = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InB6eWN4cWdxaHhpeGpjc3R3bWxxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Mzc3MTUxNDksImV4cCI6MjA1MzI5MTE0OX0.q-EkJXNnPR5hMfEhfJH6O5M-qDm7Sx5-wK0LxT8wjvM'

supabase = create_client(url, key)

def get_students():
    """Get list of students from database."""
    try:
        response = supabase.table('students').select('id, name').execute()
        return response.data or []
    except Exception as e:
        print(f"Error fetching students: {e}")
        return []

def clear_existing_encodings(student_id):
    """Clear existing encodings for a student."""
    try:
        supabase.table('student_face_encodings').delete().eq('student_id', student_id).execute()
        print(f"  Cleared existing encodings for {student_id}")
    except Exception as e:
        print(f"  Warning: Could not clear existing encodings: {e}")

def capture_and_register_face(student_id, student_name):
    """Capture face from webcam and register it."""
    print(f"\nRegistering face for: {student_name} ({student_id})")
    print("Opening camera... Show your face to the camera.")
    print("Press 'c' to capture, 'q' to skip this student")
    
    cap = cv2.VideoCapture(0)
    if not cap.isOpened():
        print("ERROR: Could not open camera!")
        return False
    
    face_captured = False
    while True:
        ret, frame = cap.read()
        if not ret:
            print("ERROR: Could not read frame from camera")
            break
        
        # Detect faces in the frame
        rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        face_locations = face_recognition.face_locations(rgb_frame, model="hog")
        
        # Draw rectangles around detected faces
        for top, right, bottom, left in face_locations:
            cv2.rectangle(frame, (left, top), (right, bottom), (0, 255, 0), 2)
        
        cv2.putText(frame, f"Press 'c' to capture (found {len(face_locations)} faces)", 
                    (10, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 255, 0), 2)
        
        cv2.imshow(f"Enroll {student_name} - Press 'c' to capture, 'q' to skip", frame)
        
        key = cv2.waitKey(1) & 0xFF
        if key == ord('c') and face_locations:
            print(f"  Capturing face...")
            face_captured = True
            # Encode the frame to base64
            _, buffer = cv2.imencode('.jpg', frame)
            image_base64 = base64.b64encode(buffer).decode()
            cap.release()
            cv2.destroyAllWindows()
            break
        elif key == ord('q'):
            print(f"  Skipping {student_name}")
            cap.release()
            cv2.destroyAllWindows()
            return False
    
    if not face_captured:
        cap.release()
        cv2.destroyAllWindows()
        return False
    
    # Register the captured face
    print(f"  Registering face encoding...")
    try:
        # Clear existing encodings first
        clear_existing_encodings(student_id)
        
        # Generate and store encodings
        rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        face_locations = face_recognition.face_locations(rgb_frame, model="hog")
        
        if not face_locations:
            print(f"  ERROR: No face detected in captured image")
            return False
        
        # Generate multiple encodings for robustness
        encodings_list = []
        for jitters in [1, 2, 3]:
            try:
                face_encoding = face_recognition.face_encodings(rgb_frame, face_locations, num_jitters=jitters)[0]
                encodings_list.append(face_encoding.tolist())
                print(f"    Generated encoding variant {jitters}")
            except Exception as e:
                print(f"    Warning: Failed to generate encoding with {jitters} jitters: {e}")
        
        # Store encodings
        stored_count = 0
        for i, encoding in enumerate(encodings_list):
            try:
                supabase.table('student_face_encodings').insert({
                    'student_id': student_id,
                    'encoding': encoding
                }).execute()
                stored_count += 1
            except Exception as e:
                print(f"    Warning: Failed to store encoding variant {i+1}: {e}")
        
        if stored_count > 0:
            print(f"  ✓ Successfully registered {student_name} with {stored_count} encodings")
            return True
        else:
            print(f"  ERROR: Could not store any encodings")
            return False
    
    except Exception as e:
        print(f"  ERROR: Failed to register face: {e}")
        return False

def main():
    print("CAMERA-BASED FACE ENROLLMENT")
    print("=" * 50)
    
    students = get_students()
    if not students:
        print("No students found in database")
        return
    
    print(f"Found {len(students)} students")
    print("\nStarting enrollment process...")
    print("For each student:")
    print("  1. Camera will open")
    print("  2. Show your face clearly to the camera")
    print("  3. Press 'c' to capture, 'q' to skip")
    print()
    
    registered_count = 0
    for student in students:
        student_id = student['id']
        student_name = student['name']
        
        if capture_and_register_face(student_id, student_name):
            registered_count += 1
        
        time.sleep(1)  # Brief pause between students
    
    print(f"\n{'='*50}")
    print(f"Enrollment complete: {registered_count}/{len(students)} students registered")
    print("Face recognition is now ready!")

if __name__ == '__main__':
    main()
