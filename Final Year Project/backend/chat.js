// import dotenv from "dotenv";
// dotenv.config(); // 🔥 MUST BE FIRST

// import OpenAI from "openai";
// import { supabase } from "./supabase.js";

// const openai = new OpenAI({
//   apiKey: process.env.OPENAI_API_KEY,
// });

// export async function chatHandler(req, res) {
//   try {
//     if (!process.env.OPENAI_API_KEY) {
//       console.error("OPENAI_API_KEY is not set in environment");
//       return res.status(500).json({ reply: "AI service is not configured. Contact the administrator." });
//     }
//     // 1️⃣ Read user message & identity
//     const { message, user_id } = req.body;

//     if (!message || !user_id) {
//       return res.status(400).json({
//         reply: "Please provide both message and user_id.",
//       });
//     }

//     // 2️⃣ Get auth user to determine role
//     const { data: { user: authUser }, error: authError } = await supabase.auth.admin.getUserById(user_id);
    
//     // 3️⃣ Fetch from users table to get role
//     const { data: userRow, error: userError } = await supabase
//       .from("users")
//       .select("id, role, email")
//       .eq("auth_id", user_id)
//       .single();

//     if (userError || !userRow) {
//       console.error("USER LOOKUP ERROR 👉", userError?.message);
//       return res.json({
//         reply: "Hello! I'm your AI campus assistant. How can I help you today?",
//       });
//     }

//     let profile = null;
//     let attendance = [];
//     const role = userRow.role;

//     // 4️⃣ Fetch role-specific profile
//     if (role === "student") {
//       const { data: studentProfile, error: profileError } = await supabase
//         .from("students")
//         .select("*")
//         .eq("user_id", userRow.id)
//         .single();

//       if (!profileError && studentProfile) {
//         profile = studentProfile;
        
//         // Fetch attendance for student
//         const { data: attendanceData, error: attendanceError } = await supabase
//           .from("attendance")
//           .select("status")
//           .eq("student_id", studentProfile.id);

//         if (!attendanceError && attendanceData) {
//           attendance = attendanceData;
//         }
//       }
//     } else if (role === "teacher") {
//       const { data: teacherProfile, error: profileError } = await supabase
//         .from("teachers")
//         .select("*")
//         .eq("user_id", userRow.id)
//         .single();

//       if (!profileError && teacherProfile) {
//         profile = teacherProfile;
//       }
//     }

//     const total = attendance?.length || 0;
//     const present = attendance?.filter((a) => a.status === "present").length || 0;
//     const attendancePercentage = total > 0 ? ((present / total) * 100).toFixed(2) : 0;

//     // 5️⃣ Build AI context
//     let systemPrompt = `
// You are a helpful AI assistant for NMAM Institute of Technology campus.

// User details:
// Role: ${role.charAt(0).toUpperCase() + role.slice(1)}
// Name: ${profile?.name || "Unknown"}
// Department: ${profile?.department || profile?.specialization || "Not specified"}
// Email: ${userRow.email || "Unknown"}
// `;

//     if (role === "student" && profile) {
//       systemPrompt += `
// Student Info:
// Roll No: ${profile.roll_no || "Not set"}
// Year: ${profile.year || "Not set"}
// Semester: ${profile.semester || "Not set"}
// Section: ${profile.section || "Not set"}

// Attendance:
// Total classes: ${total}
// Classes attended: ${present}
// Attendance percentage: ${attendancePercentage}%
// `;
//     } else if (role === "teacher" && profile) {
//       systemPrompt += `
// Teacher Info:
// Specialization: ${profile.specialization || "Not set"}
// Qualification: ${profile.qualification || "Not set"}
// Experience: ${profile.experience ? profile.experience + " years" : "Not set"}
// `;
//     }

//     systemPrompt += `
// You can help with:
// - Academic queries (courses, syllabus, study materials)
// - Attendance information
// - Exam schedules and results
// - Assignment and submission queries
// - General campus information
// - Timetable inquiries

// Provide clear, helpful, and concise answers. If you don't have specific information, guide the user on where to find it.
// `;

//     // 6️⃣ Call GPT (model configurable via env var)
//     const model = process.env.OPENAI_MODEL || "gpt-3.5-turbo";
//     const response = await openai.chat.completions.create({
//       model,
//       messages: [
//         { role: "system", content: systemPrompt },
//         { role: "user", content: message },
//       ],
//       temperature: 0.7,
//       max_tokens: 500,
//     });

//     // 7️⃣ Send reply
//     const replyText = response?.choices?.[0]?.message?.content || "Sorry, I couldn't generate a reply.";
//     res.json({ reply: replyText });
//   } catch (err) {
//     console.error("CHAT ERROR 👉", err?.response?.data || err?.message || err);
//     res.status(500).json({
//       reply: "Sorry, I'm having trouble processing your request right now. Please try again later.",
//     });
//   }
// }
// import dotenv from "dotenv";
// dotenv.config(); // 🔥 MUST BE FIRST

// import { GoogleGenerativeAI } from "@google/generative-ai";
// import { supabase } from "./supabase.js";

// const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// export async function chatHandler(req, res) {
//   try {
//     if (!process.env.GEMINI_API_KEY) {
//       console.error("GEMINI_API_KEY is not set in environment");
//       return res.status(500).json({ reply: "AI service is not configured. Contact the administrator." });
//     }
//     // 1️⃣ Read user message & identity
//     const { message, user_id } = req.body;

//     if (!message || !user_id) {
//       return res.status(400).json({
//         reply: "Please provide both message and user_id.",
//       });
//     }

//     // 2️⃣ Get auth user to determine role
//     const { data: { user: authUser }, error: authError } = await supabase.auth.admin.getUserById(user_id);
    
//     // 3️⃣ Fetch from users table to get role
//     const { data: userRow, error: userError } = await supabase
//       .from("users")
//       .select("id, role, email")
//       .eq("auth_id", user_id)
//       .single();

//     if (userError || !userRow) {
//       console.error("USER LOOKUP ERROR 👉", userError?.message);
//       return res.json({
//         reply: "Hello! I'm your AI campus assistant. How can I help you today?",
//       });
//     }

//     let profile = null;
//     let attendance = [];
//     const role = userRow.role;

//     // 4️⃣ Fetch role-specific profile
//     if (role === "student") {
//       const { data: studentProfile, error: profileError } = await supabase
//         .from("students")
//         .select("*")
//         .eq("user_id", userRow.id)
//         .single();

//       if (!profileError && studentProfile) {
//         profile = studentProfile;
        
//         // Fetch attendance for student
//         const { data: attendanceData, error: attendanceError } = await supabase
//           .from("attendance")
//           .select("status")
//           .eq("student_id", studentProfile.id);

//         if (!attendanceError && attendanceData) {
//           attendance = attendanceData;
//         }
//       }
//     } else if (role === "teacher") {
//       const { data: teacherProfile, error: profileError } = await supabase
//         .from("teachers")
//         .select("*")
//         .eq("user_id", userRow.id)
//         .single();

//       if (!profileError && teacherProfile) {
//         profile = teacherProfile;
//       }
//     }

//     const total = attendance?.length || 0;
//     const present = attendance?.filter((a) => a.status === "present").length || 0;
//     const attendancePercentage = total > 0 ? ((present / total) * 100).toFixed(2) : 0;

//     // 5️⃣ Build AI context
//     let systemPrompt = `
// You are a helpful AI assistant for NMAM Institute of Technology campus.

// User details:
// Role: ${role.charAt(0).toUpperCase() + role.slice(1)}
// Name: ${profile?.name || "Unknown"}
// Department: ${profile?.department || profile?.specialization || "Not specified"}
// Email: ${userRow.email || "Unknown"}
// `;

//     if (role === "student" && profile) {
//       systemPrompt += `
// Student Info:
// Roll No: ${profile.roll_no || "Not set"}
// Year: ${profile.year || "Not set"}
// Semester: ${profile.semester || "Not set"}
// Section: ${profile.section || "Not set"}

// Attendance:
// Total classes: ${total}
// Classes attended: ${present}
// Attendance percentage: ${attendancePercentage}%
// `;
//     } else if (role === "teacher" && profile) {
//       systemPrompt += `
// Teacher Info:
// Specialization: ${profile.specialization || "Not set"}
// Qualification: ${profile.qualification || "Not set"}
// Experience: ${profile.experience ? profile.experience + " years" : "Not set"}
// `;
//     }

//     systemPrompt += `
// You can help with:
// - Academic queries (courses, syllabus, study materials)
// - Attendance information
// - Exam schedules and results
// - Assignment and submission queries
// - General campus information
// - Timetable inquiries

// Provide clear, helpful, and concise answers. If you don't have specific information, guide the user on where to find it.
// `;

//     // 6️⃣ Call Gemini
//     const model = genAI.getGenerativeModel({
//       model: process.env.GEMINI_MODEL || "gemini-2.0-flash",
//       systemInstruction: systemPrompt,
//     });

//     const response = await model.generateContent(message);

//     // 7️⃣ Send reply
//     const replyText = response?.response?.text() || "Sorry, I couldn't generate a reply.";
//     res.json({ reply: replyText });
//   } catch (err) {
//     console.error("CHAT ERROR 👉", err?.response?.data || err?.message || err);
//     res.status(500).json({
//       reply: "Sorry, I'm having trouble processing your request right now. Please try again later.",
//     });
//   }
// }
import dotenv from "dotenv";
dotenv.config(); // 🔥 MUST BE FIRST

import Groq from "groq-sdk";
import supabase from "./supabaseClient.js";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

export async function chatHandler(req, res) {
  try {
    if (!process.env.GROQ_API_KEY) {
      console.error("GROQ_API_KEY is not set in environment");
      return res.status(500).json({ reply: "AI service is not configured. Contact the administrator." });
    }
    // 1️⃣ Read user message & identity
    const { message, user_id } = req.body;

    if (!message || !user_id) {
      return res.status(400).json({
        reply: "Please provide both message and user_id.",
      });
    }

    // 2️⃣ Get auth user to determine role
    const { data: { user: authUser }, error: authError } = await supabase.auth.admin.getUserById(user_id);
    
    // 3️⃣ Fetch from users table to get role
    const { data: userRow, error: userError } = await supabase
      .from("users")
      .select("id, role, email")
      .eq("auth_id", user_id)
      .single();

    if (userError || !userRow) {
      console.error("USER LOOKUP ERROR 👉", userError?.message);
      return res.json({
        reply: "Hello! I'm your AI campus assistant. How can I help you today?",
      });
    }

    let profile = null;
    let attendance = [];
    const role = userRow.role;

    // 4️⃣ Fetch role-specific profile
    if (role === "student") {
      const { data: studentProfile, error: profileError } = await supabase
        .from("students")
        .select("*")
        .eq("user_id", userRow.id)
        .single();

      if (!profileError && studentProfile) {
        profile = studentProfile;
        
        // Fetch attendance for student
        const { data: attendanceData, error: attendanceError } = await supabase
          .from("attendance")
          .select("status")
          .eq("student_id", studentProfile.id);

        if (!attendanceError && attendanceData) {
          attendance = attendanceData;
        }
      }
    } else if (role === "teacher") {
      const { data: teacherProfile, error: profileError } = await supabase
        .from("teachers")
        .select("*")
        .eq("user_id", userRow.id)
        .single();

      if (!profileError && teacherProfile) {
        profile = teacherProfile;
      }
    }

    const total = attendance?.length || 0;
    const present = attendance?.filter((a) => a.status === "present").length || 0;
    const attendancePercentage = total > 0 ? ((present / total) * 100).toFixed(2) : 0;

    // 5️⃣ Build AI context
    let systemPrompt = `
You are a helpful AI assistant for NMAM Institute of Technology campus.

User details:
Role: ${role.charAt(0).toUpperCase() + role.slice(1)}
Name: ${profile?.name || "Unknown"}
Department: ${profile?.department || profile?.specialization || "Not specified"}
Email: ${userRow.email || "Unknown"}
`;

    if (role === "student" && profile) {
      systemPrompt += `
Student Info:
Roll No: ${profile.roll_no || "Not set"}
Year: ${profile.year || "Not set"}
Semester: ${profile.semester || "Not set"}
Section: ${profile.section || "Not set"}

Attendance:
Total classes: ${total}
Classes attended: ${present}
Attendance percentage: ${attendancePercentage}%
`;
    } else if (role === "teacher" && profile) {
      systemPrompt += `
Teacher Info:
Specialization: ${profile.specialization || "Not set"}
Qualification: ${profile.qualification || "Not set"}
Experience: ${profile.experience ? profile.experience + " years" : "Not set"}
`;
    }

    systemPrompt += `
You can help with:
- Academic queries (courses, syllabus, study materials)
- Attendance information
- Exam schedules and results
- Assignment and submission queries
- General campus information
- Timetable inquiries

Provide clear, helpful, and concise answers. If you don't have specific information, guide the user on where to find it.
`;

    // 6️⃣ Call Groq (Llama model - free tier)
    const response = await groq.chat.completions.create({
      model: process.env.GROQ_MODEL || "llama-3.1-8b-instant",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: message },
      ],
      temperature: 0.7,
      max_tokens: 500,
    });

    // 7️⃣ Send reply
    const replyText = response?.choices?.[0]?.message?.content || "Sorry, I couldn't generate a reply.";
    res.json({ reply: replyText });
  } catch (err) {
    console.error("CHAT ERROR 👉", err?.response?.data || err?.message || err);
    res.status(500).json({
      reply: "Sorry, I'm having trouble processing your request right now. Please try again later.",
    });
  }
}
