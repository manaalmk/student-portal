import os

# Supabase Configuration
import os
from dotenv import load_dotenv

load_dotenv()  # Load .env if present

# Supabase Configuration
SUPABASE_URL = os.getenv('SUPABASE_URL', 'https://gbdklprzbgdnmripdqvq.supabase.co')
SUPABASE_SERVICE_KEY = os.getenv('SUPABASE_SERVICE_ROLE_KEY', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdiZGtscHJ6Ymdkbm1yaXBkcXZxIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1NjI2ODQ3NywiZXhwIjoyMDcxODQ0NDc3fQ.z1MALVQRyM-HsX5ULgNboZ87hk1qzmUvYtoJVWojFSc')

# Dataset folder for student face images
DATASET_FOLDER = 'dataset'

# Flask Configuration
PORT = int(os.getenv('PORT', 8000))
CAMERA_SOURCE = os.getenv('CAMERA_SOURCE', '')  # Example: rtsp://user:pass@camera-ip/stream
CAMERA_INDEX = int(os.getenv('CAMERA_INDEX', 0))  # Default to first camera
