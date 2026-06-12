from datetime import datetime
import logging

logger = logging.getLogger(__name__)

class AttendanceService:
    def __init__(self):
        try:
            from supabase import create_client
            from config import SUPABASE_URL, SUPABASE_SERVICE_KEY
            self.supabase = create_client(SUPABASE_URL, SUPABASE_SERVICE_KEY)
            self.use_supabase = True
            logger.info("✓ Connected to Supabase for attendance tracking")
        except ImportError:
            logger.warning("⚠ Supabase not available. Using in-memory attendance storage.")
            self.use_supabase = False
            self.attendance_records = []

    def _find_person_id(self, person_type, person_id, person_name):
        if person_id:
            return person_id
        if not self.use_supabase or not person_name:
            return None

        try:
            if person_type == 'teacher':
                response = self.supabase.table('teachers').select('id').eq('name', person_name).limit(1).execute()
            else:
                response = self.supabase.table('students').select('id').eq('name', person_name).limit(1).execute()

            if response.data and len(response.data) > 0:
                return response.data[0]['id']
        except Exception as err:
            logger.warning(f"Could not resolve {person_type}_id for '{person_name}': {err}")
        return None

    def _find_course_id(self, subject):
        if not self.use_supabase or not subject:
            return None

        try:
            # Prefer exact name match, fallback to code match if necessary
            response = self.supabase.table('courses').select('id').eq('name', subject).limit(1).execute()
            if response.data and len(response.data) > 0:
                return response.data[0]['id']

            response = self.supabase.table('courses').select('id').eq('code', subject).limit(1).execute()
            if response.data and len(response.data) > 0:
                return response.data[0]['id']
        except Exception as err:
            logger.warning(f"Could not resolve course_id for subject '{subject}': {err}")
        return None

    def _has_marked_attendance(self, student_id, teacher_id, course_id, person_name, subject, date, period=None):
        if not self.use_supabase:
            return False

        try:
            query = self.supabase.table('attendance').select('id').limit(1)

            if student_id:
                query = query.eq('student_id', student_id)
            if teacher_id:
                query = query.eq('teacher_id', teacher_id)
            if course_id:
                query = query.eq('course_id', course_id)
            elif subject:
                query = query.eq('subject', subject)
            if period:
                query = query.eq('period', period)
            if date:
                query = query.eq('date', date)

            # For legacy teacher records without course_id, fall back to teacher_name + subject + period
            if not student_id and not teacher_id and not course_id and person_name and subject:
                query = query.eq('student_name', person_name).eq('subject', subject)
                if period:
                    query = query.eq('period', period)
                if date:
                    query = query.eq('date', date)

            response = query.execute()
            marked = bool(response.data and len(response.data) > 0)
            if marked:
                logger.info(f"✓ Attendance already marked for {person_name or student_id or teacher_id} on {date} period={period}")
            return marked
        except Exception as err:
            logger.error(f"Error checking attendance: {err}")
            return False

    def _insert_attendance_record(self, payload):
        """Attempt to insert an attendance record using the available attendance schema."""
        try:
            response = self.supabase.table('attendance').upsert(payload).execute()
            if response.error:
                raise Exception(response.error)
            return response
        except Exception as err:
            logger.warning(f"Attendance insert failed with payload {payload}: {err}")
            return None

    def mark_attendance(self, student_name, subject, period, date=None, time_value=None, student_id=None, teacher_id=None, person_type='student', confidence_score=None, course_id=None):
        """Mark attendance for the recognized person using the available attendance schema."""
        now = datetime.now()
        date = date or now.strftime('%Y-%m-%d')
        time_value = time_value or now.strftime('%H:%M:%S')

        if isinstance(date, str) and 'T' in date:
            date = date.split('T')[0]

        if not self.use_supabase:
            self.attendance_records.append({
                'student_id': student_id if person_type == 'student' else None,
                'teacher_id': teacher_id if person_type == 'teacher' else None,
                'student_name': student_name,
                'subject': subject,
                'period': period,
                'date': date,
                'time': time_value,
                'status': 'Present',
                'marked_by_ai': True,
                'confidence_score': confidence_score
            })
            print(f"✓ [MEMORY] Attendance marked for {student_name} in {subject} on {date}")
            return True

        resolved_student_id = None
        resolved_teacher_id = None
        if person_type == 'teacher':
            resolved_teacher_id = self._find_person_id('teacher', teacher_id or student_id, student_name)
        else:
            resolved_student_id = self._find_person_id('student', student_id, student_name)

        resolved_course_id = course_id or self._find_course_id(subject)

        if self._has_marked_attendance(resolved_student_id, resolved_teacher_id, resolved_course_id, student_name, subject, date, period):
            logger.info(f"ℹ Attendance already marked for {student_name} in {subject} on {date} period={period}")
            return False

        payload = {
            'student_id': resolved_student_id,
            'teacher_id': resolved_teacher_id,
            'course_id': resolved_course_id,
            'student_name': student_name,  # Always include student_name as it's required
            'subject': subject,
            'period': period,
            'date': date,
            'time': time_value,
            'mode': 'AI',
            'status': 'Present',
            'marked_by_ai': True,
            'confidence_score': confidence_score
        }
        payload = {k: v for k, v in payload.items() if v is not None}

        response = self._insert_attendance_record(payload)
        if response and response.data and len(response.data) > 0:
            print(f"✓ [SUPABASE] Attendance marked for {student_name} in {subject} ({period}) on {date} at {time_value}")
            logger.info(f"Attendance record ID: {response.data[0].get('id')}")
            return True

        # Fallback for older schema if first insert fails
        fallback_payload = {
            'student_id': resolved_student_id,
            'teacher_id': resolved_teacher_id,
            'course_id': resolved_course_id,
            'student_name': student_name,  # Always include student_name
            'subject': subject,
            'period': period,
            'date': date,
            'time': time_value,
            'mode': 'AI',
            'status': 'Present',
            'marked_by_ai': True,
            'confidence_score': confidence_score
        }
        fallback_payload = {k: v for k, v in fallback_payload.items() if v is not None}

        response = self._insert_attendance_record(fallback_payload)
        if response and response.data and len(response.data) > 0:
            print(f"✓ [SUPABASE] Attendance marked with fallback payload for {student_name} on {date}")
            return True

        logger.error(f"Failed to insert attendance record for {student_name} in {subject} on {date}")
        return False

    def get_attendance_records(self):
        """Get all attendance records."""
        if self.use_supabase:
            try:
                response = self.supabase.table('attendance').select('*').order('date', desc=True).execute()
                return response.data
            except Exception as err:
                print(f"Error fetching attendance: {err}")
                return []
        else:
            return sorted(self.attendance_records, key=lambda x: (x['date'], x['time']), reverse=True)

    def close_connection(self):
        """Close DB or cleanup resources."""
        # Supabase client is stateless; nothing to close.
        pass