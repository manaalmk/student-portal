# 🔧 Fix 400 & 406 Database Errors

## 🎯 Issues Found

### 1. 400 Bad Request Errors
```
GET /rest/v1/students?select=name,register_number,enrollment_number... 400 Bad Request
GET /rest/v1/assignments?select=*,students(name,register_number)... 400 Bad Request
```

**Cause:** Missing columns in database tables
- `students` table missing: `name`, `register_number`
- `teachers` table missing: `name`, `designation`, `image_url`

### 2. 406 Not Acceptable Errors
```
GET /rest/v1/teachers?select=id&user_id=eq.... 406 Not Acceptable
```

**Cause:** Supabase client missing proper headers (we already fixed this in frontend, but may need RLS policies)

---

## ✅ Solution

### Step 1: Run SQL to Add Missing Columns

Copy and run `fix_database_schema.sql` in Supabase SQL Editor, or run this:

```sql
-- Add missing columns to students table
ALTER TABLE students ADD COLUMN IF NOT EXISTS register_number VARCHAR(50);
ALTER TABLE students ADD COLUMN IF NOT EXISTS name VARCHAR(200);

-- Add missing columns to teachers table
ALTER TABLE teachers ADD COLUMN IF NOT EXISTS designation VARCHAR(100);
ALTER TABLE teachers ADD COLUMN IF NOT EXISTS name VARCHAR(200);
ALTER TABLE teachers ADD COLUMN IF NOT EXISTS image_url TEXT;

-- Populate register_number from enrollment_number if empty
UPDATE students 
SET register_number = enrollment_number 
WHERE register_number IS NULL AND enrollment_number IS NOT NULL;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_students_register_number ON students(register_number);
CREATE INDEX IF NOT EXISTS idx_teachers_name ON teachers(name);
CREATE INDEX IF NOT EXISTS idx_teachers_designation ON teachers(designation);
```

### Step 2: Verify Frontend Supabase Client

Make sure `frontend/src/supabaseClient.js` has headers:

```javascript
const supabase = createClient(
  process.env.REACT_APP_SUPABASE_URL,
  process.env.REACT_APP_SUPABASE_ANON_KEY,
  {
    global: {
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json'
      }
    }
  }
);
```

### Step 3: Refresh Browser

After running SQL:
1. Hard refresh browser (Ctrl+Shift+R)
2. Clear cache if needed
3. 400 and 406 errors should be gone!

---

## 🐛 Error Details

### 400 Errors Breakdown

**Students Query Failing:**
```sql
-- This query fails because columns don't exist:
SELECT name, register_number, enrollment_number 
FROM students 
WHERE user_id = '...';
```

**Fix:** Add missing columns (see Step 1 above)

**Assignments Query Failing:**
```sql
-- This fails because students table lacks columns:
SELECT *, students(name, register_number) 
FROM assignments 
WHERE course_id = '...';
```

**Fix:** After adding columns to students table, this will work

### 406 Errors Breakdown

**Teachers Query:**
```sql
-- May fail due to RLS policies:
SELECT id FROM teachers WHERE user_id = '...';
```

**Possible causes:**
1. Missing headers (already fixed)
2. RLS policies blocking query
3. User not authenticated properly

**Fix:** After adding columns, verify RLS policies allow reads

---

## 🔍 Database Schema Status

### Current Issues:

| Table | Missing Column | Status |
|-------|---------------|---------|
| `students` | `name` | ⚠️ Need to add |
| `students` | `register_number` | ⚠️ Need to add |
| `teachers` | `name` | ⚠️ Need to add |
| `teachers` | `designation` | ⚠️ Need to add |
| `teachers` | `image_url` | ⚠️ Need to add |

### After Running SQL:

| Table | Column | Status |
|-------|--------|---------|
| `students` | `name` | ✅ Added |
| `students` | `register_number` | ✅ Added |
| `students` | `enrollment_number` | ✅ Existing |
| `teachers` | `name` | ✅ Added |
| `teachers` | `designation` | ✅ Added |
| `teachers` | `image_url` | ✅ Added |

---

## 📊 Frontend Queries That Will Work After Fix

### Students List:
```javascript
const { data } = await supabase
  .from("students")
  .select("name, register_number, enrollment_number")
  .eq("user_id", userId);
// ✅ Will work after adding columns
```

### Teacher Profile:
```javascript
const { data } = await supabase
  .from("teachers")
  .select("name, designation, image_url")
  .eq("user_id", userId);
// ✅ Will work after adding columns
```

### Assignments with Students:
```javascript
const { data } = await supabase
  .from("assignments")
  .select("*, students(name, register_number)")
  .eq("course_id", courseId);
// ✅ Will work after adding columns
```

---

## ✅ Verification

### After Running SQL, Check:

1. **Students Table:**
```sql
SELECT column_name, data_type 
FROM information_schema.columns
WHERE table_name = 'students'
AND column_name IN ('name', 'register_number', 'enrollment_number');
```

Should return all 3 columns.

2. **Teachers Table:**
```sql
SELECT column_name, data_type 
FROM information_schema.columns
WHERE table_name = 'teachers'
AND column_name IN ('name', 'designation', 'image_url');
```

Should return all 3 columns.

3. **Test in Frontend:**
- Refresh browser
- Check console - should have no 400/406 errors
- Navigate through pages - all should load

---

## 🎯 Expected Results

### Before Fix:
❌ 400 Bad Request - column "register_number" does not exist  
❌ 400 Bad Request - column "name" does not exist  
❌ 406 Not Acceptable - teachers query failing  

### After Fix:
✅ All student queries working  
✅ All teacher queries working  
✅ No 400 errors  
✅ No 406 errors  

---

## 📝 Alternative: Use Backend API

If you prefer to avoid direct Supabase queries, use backend API:

```javascript
// Instead of direct query:
const { data } = await supabase.from("students").select("*");

// Use backend API:
const response = await fetch('http://localhost:5000/api/students');
const { students } = await response.json();
```

Backend uses service role key which bypasses RLS!

---

## 🆘 If Errors Persist

### Check Console for Exact Error:
```
400 Bad Request: column "xyz" does not exist
```
→ Run the fix SQL again, column wasn't added

```
406 Not Acceptable
```
→ Check Supabase client has headers

```
403 Forbidden
```
→ Check RLS policies allow the query

### Debug Steps:
1. Run `fix_database_schema.sql`
2. Hard refresh browser (Ctrl+Shift+R)
3. Check console for errors
4. If still failing, check browser Network tab for exact error message
5. Verify columns exist using SQL above

---

## ✅ Summary

**Problem:** Missing database columns causing 400/406 errors  
**Solution:** Run `fix_database_schema.sql` to add missing columns  
**Result:** All queries will work, no more 400/406 errors  

**Action Required:**
1. Run the SQL script in Supabase
2. Refresh browser
3. Test application - errors should be gone!

---

**After running the SQL, your application will be fully functional!** 🎉
