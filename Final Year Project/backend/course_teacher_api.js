import supabase from "./supabaseClient.js";

/**
 * Get all course-teacher assignments
 */
export async function getCourseTeacherAssignments(req, res) {
  try {
    const { data, error } = await supabase
      .from("course_teachers")
      .select(`
        id,
        course_id,
        teacher_id,
        is_primary,
        created_at,
        courses (id, code, name, department),
        teachers (id, employee_id, name)
      `)
      .order("created_at", { ascending: false });

    if (error) throw error;

    res.json({ success: true, data: data || [] });
  } catch (err) {
    console.error("Get course-teacher assignments error:", err);
    res.status(500).json({ error: err.message });
  }
}

/**
 * Get all courses
 */
export async function getCourses(req, res) {
  try {
    const { data, error } = await supabase
      .from("courses")
      .select("*")
      .order("code");

    if (error) throw error;

    res.json({ success: true, data: data || [] });
  } catch (err) {
    console.error("Get courses error:", err);
    res.status(500).json({ error: err.message });
  }
}

/**
 * Get all teachers
 */
export async function getTeachers(req, res) {
  try {
    const { data, error } = await supabase
      .from("teachers")
      .select("id, employee_id, department, name")
      .order("name");

    if (error) throw error;

    res.json({ success: true, data: data || [] });
  } catch (err) {
    console.error("Get teachers error:", err);
    res.status(500).json({ error: err.message });
  }
}

/**
 * Create a new course-teacher assignment
 */
export async function createCourseTeacherAssignment(req, res) {
  try {
    const { course_id, teacher_id, is_primary } = req.body;

    if (!course_id || !teacher_id) {
      return res.status(400).json({ 
        error: "Missing required fields: course_id, teacher_id" 
      });
    }

    // Check if assignment already exists
    const { data: existing } = await supabase
      .from("course_teachers")
      .select("id")
      .eq("course_id", course_id)
      .eq("teacher_id", teacher_id)
      .single();

    if (existing) {
      return res.status(409).json({ 
        error: "This teacher is already assigned to this course" 
      });
    }

    // If setting as primary, unset other primary teachers for this course
    if (is_primary) {
      await supabase
        .from("course_teachers")
        .update({ is_primary: false })
        .eq("course_id", course_id)
        .eq("is_primary", true);
    }

    // Insert new assignment
    const { data, error } = await supabase
      .from("course_teachers")
      .insert({
        course_id,
        teacher_id,
        is_primary: is_primary !== undefined ? is_primary : true,
      })
      .select()
      .single();

    if (error) throw error;

    res.json({ 
      success: true, 
      message: "Teacher assigned successfully",
      data 
    });
  } catch (err) {
    console.error("Create course-teacher assignment error:", err);
    res.status(500).json({ error: err.message });
  }
}

/**
 * Update a course-teacher assignment
 */
export async function updateCourseTeacherAssignment(req, res) {
  try {
    const { id } = req.params;
    const { is_primary } = req.body;

    if (!id) {
      return res.status(400).json({ error: "Missing assignment ID" });
    }

    // Get the assignment to find the course_id
    const { data: assignment } = await supabase
      .from("course_teachers")
      .select("course_id")
      .eq("id", id)
      .single();

    if (!assignment) {
      return res.status(404).json({ error: "Assignment not found" });
    }

    // If setting as primary, unset other primary teachers for this course
    if (is_primary) {
      await supabase
        .from("course_teachers")
        .update({ is_primary: false })
        .eq("course_id", assignment.course_id)
        .eq("is_primary", true)
        .neq("id", id);
    }

    // Update the assignment
    const { data, error } = await supabase
      .from("course_teachers")
      .update({ is_primary })
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;

    res.json({ 
      success: true, 
      message: "Assignment updated successfully",
      data 
    });
  } catch (err) {
    console.error("Update course-teacher assignment error:", err);
    res.status(500).json({ error: err.message });
  }
}

/**
 * Delete a course-teacher assignment
 */
export async function deleteCourseTeacherAssignment(req, res) {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ error: "Missing assignment ID" });
    }

    const { error } = await supabase
      .from("course_teachers")
      .delete()
      .eq("id", id);

    if (error) throw error;

    res.json({ 
      success: true, 
      message: "Assignment deleted successfully" 
    });
  } catch (err) {
    console.error("Delete course-teacher assignment error:", err);
    res.status(500).json({ error: err.message });
  }
}
