import { createClient } from "@supabase/supabase-js";

// Use environment variables for local development if available.
// Create a .env.local file with REACT_APP_SUPABASE_URL and REACT_APP_SUPABASE_ANON_KEY.
const supabaseUrl = process.env.REACT_APP_SUPABASE_URL || "https://gbdklprzbgdnmripdqvq.supabase.co";
const supabaseAnonKey = process.env.REACT_APP_SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdiZGtscHJ6Ymdkbm1yaXBkcXZxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTYyNjg0NzcsImV4cCI6MjA3MTg0NDQ3N30.Xon35NZvtcseNzoJ5Frsa5ziqKli9afvxUvafYlN93k";

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true
  },
  global: {
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json'
    }
  }
});
