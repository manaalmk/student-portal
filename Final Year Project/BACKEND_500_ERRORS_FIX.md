# 🔧 Backend 500 Errors - Missing Endpoints

## 🎯 Problem Summary

Frontend is calling several backend API endpoints that either:
1. **Don't exist** in server.js
2. **Have errors** in their implementation
3. **Are incomplete** or missing error handling

## ❌ Missing/Broken Endpoints

### 1. `/api/attendance/session` - **MISSING**
**Error:** `500 Internal Server Error`  
**Called by:** CCTVAttendanceNew.js  
**Purpose:** Get current attendance session status

**Solution:** Endpoint doesn't exist, needs to be created

---

### 2. `/api/attendance/subject-summary` - **HAS ERRORS**
**Error:** `500 Internal Server Error`  
**Called by:** Various teacher pages  
**Purpose:** Get attendance summary by subject

**Likely Issue:** Database query error or data processing error

---

### 3. `/api/attendance/all-records` - **HAS ERRORS**  
**Error:** `500 Internal Server Error`  
**Called by:** TeacherAllAttendance.js  
**Purpose:** Get all attendance records with filters

**Likely Issue:** Complex query with joins failing

---

### 4. `/api/teacher-attendance` - **HAS ERRORS**
**Error:** `500 Internal Server Error`  
**Called by:** TeacherMyAttendance.js  
**Purpose:** Mark teacher attendance

**Likely Issue:** Database insert/update error

---

## ✅ Quick Fix: Create Missing Endpoint

Add this to `server.js` after the existing attendance routes:

```javascript
// Attendance session status endpoint
app.get("/api/attendance/session", async (req, res) => {
  try {
    const { supabase } = await import("./supabaseClient.js");
    
    const { data: session, error } = await supabase
      .from("attendance_sessions")
      .select("*")
      .eq("status", "active")
      .order("started_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      console.error("Session query error:", error);
      return res.status(500).json({ error: error.message });
    }

    if (!session) {
      return res.json({ 
        success: false, 
        message: "No active session",
        session: null
      });
    }

    res.json({ 
      success: true, 
      session 
    });
  } catch (err) {
    console.error("Session status error:", err);
    res.status(500).json({ error: err.message });
  }
});
```

---

## 🔍 How to Debug 500 Errors

### Step 1: Check Backend Terminal

Look for error messages in the terminal running `node server.js`:
```
Error: Cannot read property 'X' of undefined
  at /path/to/server.js:123:45
```

### Step 2: Add Logging to Endpoints

Add console.log statements to see what's failing:

```javascript
app.get("/api/attendance/subject-summary", async (req, res) => {
  try {
    console.log("📊 Subject summary request:", req.query);
    
    // ... your code ...
    
    console.log("✅ Query successful, records:", data.length);
    res.json({ success: true, data });
  } catch (err) {
    console.error("❌ Subject summary error:", err);
    res.status(500).json({ error: err.message, stack: err.stack });
  }
});
```

### Step 3: Test Endpoints Directly

Use browser or Postman:
```
GET http://localhost:5000/api/attendance/subject-summary?date_from=2024-01-01
```

---

## 🚀 Temporary Workaround

Until endpoints are fixed, you can:

1. **Disable failing features** in frontend temporarily
2. **Mock the responses** in frontend
3. **Use try-catch** to prevent UI crashes

### Example: Frontend Error Handling

```javascript
// In frontend component
try {
  const response = await fetch("/api/attendance/subject-summary");
  if (!response.ok) {
    console.warn("API returned error, using empty data");
    setData([]);
    return;
  }
  const data = await response.json();
  setData(data);
} catch (err) {
  console.error("API call failed:", err);
  setData([]); // Use empty data instead of crashing
}
```

---

## 📋 Action Items

### Priority 1: Fix Critical Endpoints
- [ ] Check backend terminal for actual error messages
- [ ] Fix `/api/attendance/subject-summary`
- [ ] Fix `/api/attendance/all-records`  
- [ ] Fix `/api/teacher-attendance`

### Priority 2: Add Missing Endpoints
- [ ] Create `/api/attendance/session`
- [ ] Add proper error handling to all endpoints
- [ ] Add logging for debugging

### Priority 3: Frontend Resilience
- [ ] Add error boundaries to catch crashes
- [ ] Add fallback UI for failed API calls
- [ ] Show user-friendly error messages

---

## 🔧 Recommended Fix Process

1. **Stop backend server** (Ctrl+C)

2. **Check terminal** for any startup errors

3. **Restart backend** and watch for errors:
   ```bash
   cd "Final Year Project/backend"
   node server.js
   ```

4. **Look for these in terminal:**
   - Import errors
   - Supabase connection errors
   - Route registration errors

5. **Test each failing endpoint:**
   ```bash
   # In browser or Postman
   GET http://localhost:5000/api/attendance/subject-summary
   GET http://localhost:5000/api/attendance/all-records
   POST http://localhost:5000/api/teacher-attendance
   ```

6. **Check terminal** after each request for error details

---

## 💡 Common Causes of 500 Errors

### 1. Missing Supabase Import
```javascript
// Wrong
const data = await supabase.from("table").select();

// Right
const { supabase } = await import("./supabaseClient.js");
const { data } = await supabase.from("table").select();
```

### 2. Undefined Variables
```javascript
// Wrong - 'courses' might be undefined
const name = courses.name;

// Right
const name = courses?.name || "Unknown";
```

### 3. Missing Error Handling
```javascript
// Wrong
const { data } = await supabase.from("table").select();
return res.json(data);

// Right
const { data, error } = await supabase.from("table").select();
if (error) {
  return res.status(500).json({ error: error.message });
}
return res.json(data);
```

### 4. Database Schema Mismatch
```javascript
// Table doesn't exist or columns are wrong
await supabase.from("attendance_sessions").select(); // ❌ Table might not exist
```

---

## 📝 Next Steps

1. **Share backend terminal output** - What errors show when you access those pages?

2. **Test specific endpoint:**
   ```bash
   # Open browser
   http://localhost:5000/api/attendance/subject-summary?date_from=2024-01-01
   ```

3. **Check which endpoints exist:**
   ```bash
   # In backend folder
   grep -n "app.get\\|app.post" server.js | grep attendance
   ```

---

## ✅ Expected Fix Timeline

- **Immediate:** Add missing `/api/attendance/session` endpoint
- **Short-term:** Fix error handling in existing endpoints
- **Long-term:** Add comprehensive logging and error boundaries

**The 500 errors are backend issues, not frontend code problems!** ✅
