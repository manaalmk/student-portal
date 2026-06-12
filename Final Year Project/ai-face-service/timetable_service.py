from datetime import datetime
import logging

logger = logging.getLogger(__name__)

class TimetableService:
    def __init__(self):
        try:
            from supabase import create_client
            from config import SUPABASE_URL, SUPABASE_SERVICE_KEY
            self.supabase = create_client(SUPABASE_URL, SUPABASE_SERVICE_KEY)
            self.use_supabase = True
            logger.info("Connected to Supabase.")
        except ImportError:
            print("Supabase not available. Using demo timetable.")
            self.use_supabase = False
            self.demo_timetable = [
                {'day': 'Monday', 'period': '1', 'subject': 'Mathematics', 'start_time': '09:00:00', 'end_time': '10:00:00'},
                {'day': 'Monday', 'period': '2', 'subject': 'Physics', 'start_time': '10:00:00', 'end_time': '11:00:00'},
                {'day': 'Tuesday', 'period': '1', 'subject': 'Chemistry', 'start_time': '09:00:00', 'end_time': '10:00:00'},
                {'day': 'Tuesday', 'period': '2', 'subject': 'Biology', 'start_time': '10:00:00', 'end_time': '11:00:00'},
            ]

    def get_current_period(self, teacher_id=None):
        """Get the current period based on current day and time.

        If teacher_id is provided, the period is filtered to that teacher's current class.
        """
        now = datetime.now()
        current_day = now.strftime('%A')  # e.g., 'Monday'
        current_time = now.strftime('%H:%M:%S')

        if self.use_supabase:
            try:
                # Query timetable with course information
                query = self.supabase.table('timetable').select('''
                    id,
                    course_id,
                    teacher_id,
                    start_time,
                    end_time,
                    room,
                    courses (
                        name,
                        code
                    )
                ''').eq('day', current_day)

                if teacher_id:
                    query = query.eq('teacher_id', teacher_id)

                response = query.execute()

                if response.data and len(response.data) > 0:
                    # Find the first matching period
                    for entry in response.data:
                        if entry['start_time'] <= current_time <= entry['end_time']:
                            return {
                                'subject': entry['courses']['name'] if entry['courses'] else 'Unknown',
                                'course_id': entry.get('course_id'),
                                'teacher_id': entry.get('teacher_id'),
                                'period': entry['start_time'].split(':')[0],  # Use hour as period
                                'start_time': entry['start_time'],
                                'end_time': entry['end_time'],
                                'room': entry.get('room', 'Unknown')
                            }
                    return None
                else:
                    return None
            except Exception as err:
                print(f"Error querying timetable: {err}")
                return None
        else:
            # Use demo timetable
            for entry in self.demo_timetable:
                if entry['day'] == current_day:
                    if entry['start_time'] <= current_time <= entry['end_time']:
                        return entry
            return None

    def close_connection(self):
        """Close DB or cleanup resources."""
        pass
