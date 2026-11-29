
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import pool from "./db.js";
import { authenticate, allowRoles } from "./middleware.js";

dotenv.config();

const app = express();

app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || "http://localhost:5173"
  })
);

app.use(express.json());

// Health check
app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "smart-hospital-api"
  });
});

// Register patient or doctor
app.post("/api/auth/register", async (req, res) => {
  const {
    name,
    email,
    password,
    role = "patient",
    specialization,
    qualification
  } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({
      message: "Name, email and password are required"
    });
  }

  if (!["patient", "doctor"].includes(role)) {
    return res.status(400).json({
      message: "Invalid registration role"
    });
  }

  if (password.length < 8) {
    return res.status(400).json({
      message: "Password must be at least 8 characters"
    });
  }

  if (role === "doctor" && !specialization?.trim()) {
    return res.status(400).json({
      message: "Doctor specialization is required"
    });
  }

  let conn;

  try {
    conn = await pool.getConnection();

    const hash = await bcrypt.hash(password, 12);

    await conn.beginTransaction();

    const [result] = await conn.execute(
      `INSERT INTO users
       (name, email, password_hash, role)
       VALUES (?, ?, ?, ?)`,
      [
        name.trim(),
        email.trim().toLowerCase(),
        hash,
        role
      ]
    );

    const userId = result.insertId;

    // Automatically create doctor profile
    if (role === "doctor") {
      await conn.execute(
        `INSERT INTO doctors
         (user_id, specialization, qualification)
         VALUES (?, ?, ?)`,
        [
          userId,
          specialization.trim(),
          qualification?.trim() || null
        ]
      );
    }

    await conn.commit();

    res.status(201).json({
      message: "Account created successfully",
      userId
    });

  } catch (error) {
    if (conn) await conn.rollback();

    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        message: "Email already registered"
      });
    }

    console.error(error);

    res.status(500).json({
      message: "Server error"
    });

  } finally {
    if (conn) conn.release();
  }
});

// Login
app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    const [rows] = await pool.execute(
      `SELECT id, name, email, password_hash, role
       FROM users WHERE email = ?`,
      [(email || "").trim().toLowerCase()]
    );

    if (
      !rows.length ||
      !(await bcrypt.compare(password || "", rows[0].password_hash))
    ) {
      return res.status(401).json({
        message: "Invalid email or password"
      });
    }

    const user = rows[0];

    const token = jwt.sign(
      {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      },
      process.env.JWT_SECRET,
      { expiresIn: "8h" }
    );

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Server error"
    });
  }
});

// Get all doctors
app.get("/api/doctors", async (_req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT u.id, u.name, d.specialization, d.qualification
       FROM users u
       JOIN doctors d ON d.user_id = u.id
       WHERE u.role = 'doctor'
       ORDER BY u.name`
    );

    res.json(rows);

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Could not load doctors"
    });
  }
});

// Get all patients - DOCTOR ONLY
app.get(
  "/api/patients",
  authenticate,
  allowRoles("doctor"),
  async (_req, res) => {
    try {
      const [patients] = await pool.execute(
        `SELECT id, name, email
         FROM users
         WHERE role = 'patient'
         ORDER BY name`
      );

      res.json(patients);

    } catch (error) {
      console.error(error);

      res.status(500).json({
        message: "Could not fetch patients"
      });
    }
  }
);

// Book appointment
app.post(
  "/api/appointments",
  authenticate,
  allowRoles("patient"),
  async (req, res) => {
    try {
      const { doctorId, appointmentAt, reason } = req.body;

      if (!doctorId || !appointmentAt) {
        return res.status(400).json({
          message: "Doctor and appointment date are required"
        });
      }

      const date = new Date(appointmentAt);

      if (Number.isNaN(date.getTime()) || date <= new Date()) {
        return res.status(400).json({
          message: "Choose a future appointment date"
        });
      }

      const [doctor] = await pool.execute(
        "SELECT user_id FROM doctors WHERE user_id = ?",
        [doctorId]
      );

      if (!doctor.length) {
        return res.status(404).json({
          message: "Doctor not found"
        });
      }

      const [result] = await pool.execute(
        `INSERT INTO appointments
         (patient_id, doctor_id, appointment_at, reason)
         VALUES (?, ?, ?, ?)`,
        [req.user.id, doctorId, date, reason || null]
      );

      res.status(201).json({
        message: "Appointment requested",
        appointmentId: result.insertId
      });

    } catch (error) {
      console.error(error);

      res.status(500).json({
        message: "Server error"
      });
    }
  }
);

// Get appointments
app.get("/api/appointments", authenticate, async (req, res) => {
  try {
    let sql = `
      SELECT
        a.id,
        a.appointment_at,
        a.status,
        a.reason,
        p.name AS patient_name,
        d.name AS doctor_name
      FROM appointments a
      JOIN users p ON p.id = a.patient_id
      JOIN users d ON d.id = a.doctor_id
    `;

    const args = [];

    if (req.user.role === "patient") {
      sql += " WHERE a.patient_id = ?";
      args.push(req.user.id);
    }

    if (req.user.role === "doctor") {
      sql += " WHERE a.doctor_id = ?";
      args.push(req.user.id);
    }

    sql += " ORDER BY a.appointment_at DESC";

    const [rows] = await pool.execute(sql, args);

    res.json(rows);

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Could not load appointments"
    });
  }
});

// Update appointment status
app.patch(
  "/api/appointments/:id/status",
  authenticate,
  allowRoles("doctor", "admin"),
  async (req, res) => {
    try {
      const { status } = req.body;

      if (!["approved", "rejected", "completed"].includes(status)) {
        return res.status(400).json({
          message: "Invalid status"
        });
      }

      const [result] = await pool.execute(
        `UPDATE appointments
         SET status = ?
         WHERE id = ?
         AND (? = 'admin' OR doctor_id = ?)`,
        [status, req.params.id, req.user.role, req.user.id]
      );

      if (!result.affectedRows) {
        return res.status(404).json({
          message: "Appointment not found"
        });
      }

      res.json({
        message: "Appointment updated"
      });

    } catch (error) {
      console.error(error);

      res.status(500).json({
        message: "Could not update appointment"
      });
    }
  }
);

// Create medical record
app.post(
  "/api/medical-records",
  authenticate,
  allowRoles("doctor"),
  async (req, res) => {
    try {
      const { patientId, title, notes } = req.body;

      if (!patientId || !title) {
        return res.status(400).json({
          message: "Patient and title are required"
        });
      }

      const [result] = await pool.execute(
        `INSERT INTO medical_records
         (patient_id, doctor_id, title, notes)
         VALUES (?, ?, ?, ?)`,
        [patientId, req.user.id, title, notes || null]
      );

      res.status(201).json({
        message: "Medical record saved",
        recordId: result.insertId
      });

    } catch (error) {
      console.error(error);

      res.status(500).json({
        message: "Could not save medical record"
      });
    }
  }
);

// Get medical records
app.get("/api/medical-records", authenticate, async (req, res) => {
  try {
    let sql = `
      SELECT
        m.id,
        m.title,
        m.notes,
        m.created_at,
        p.name AS patient_name,
        d.name AS doctor_name
      FROM medical_records m
      JOIN users p ON p.id = m.patient_id
      JOIN users d ON d.id = m.doctor_id
    `;

    const args = [];

    if (req.user.role === "patient") {
      sql += " WHERE m.patient_id = ?";
      args.push(req.user.id);
    }

    if (req.user.role === "doctor") {
      sql += " WHERE m.doctor_id = ?";
      args.push(req.user.id);
    }

    sql += " ORDER BY m.created_at DESC";

    const [rows] = await pool.execute(sql, args);

    res.json(rows);

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Could not load medical records"
    });
  }
});

// Create prescription
app.post(
  "/api/prescriptions",
  authenticate,
  allowRoles("doctor"),
  async (req, res) => {
    const {
      patientId,
      appointmentId,
      diagnosis,
      medicines
    } = req.body;

    if (
      !patientId ||
      !diagnosis ||
      !Array.isArray(medicines) ||
      !medicines.length
    ) {
      return res.status(400).json({
        message: "Patient, diagnosis and at least one medicine are required"
      });
    }

    let conn;

    try {
      conn = await pool.getConnection();

      await conn.beginTransaction();

      const [result] = await conn.execute(
        `INSERT INTO prescriptions
         (patient_id, doctor_id, appointment_id, diagnosis)
         VALUES (?, ?, ?, ?)`,
        [
          patientId,
          req.user.id,
          appointmentId || null,
          diagnosis
        ]
      );

      for (const med of medicines) {
        if (!med.name?.trim()) {
          throw new Error("Each medicine needs a name");
        }

        await conn.execute(
          `INSERT INTO prescription_items
           (prescription_id, medicine_name, dosage, duration)
           VALUES (?, ?, ?, ?)`,
          [
            result.insertId,
            med.name.trim(),
            med.dosage || null,
            med.duration || null
          ]
        );
      }

      await conn.commit();

      res.status(201).json({
        message: "Prescription created",
        prescriptionId: result.insertId
      });

    } catch (error) {
      if (conn) await conn.rollback();

      console.error(error);

      res.status(400).json({
        message: error.message || "Could not save prescription"
      });

    } finally {
      if (conn) conn.release();
    }
  }
);

// Get prescriptions
app.get("/api/prescriptions", authenticate, async (req, res) => {
  try {
    let where = "";
    const args = [];

    if (req.user.role === "patient") {
      where = "WHERE p.patient_id = ?";
      args.push(req.user.id);
    }

    if (req.user.role === "doctor") {
      where = "WHERE p.doctor_id = ?";
      args.push(req.user.id);
    }

    const [rows] = await pool.execute(
      `SELECT
         p.id,
         p.diagnosis,
         p.created_at,
         pat.name AS patient_name,
         doc.name AS doctor_name
       FROM prescriptions p
       JOIN users pat ON pat.id = p.patient_id
       JOIN users doc ON doc.id = p.doctor_id
       ${where}
       ORDER BY p.created_at DESC`,
      args
    );

    for (const row of rows) {
      const [items] = await pool.execute(
        `SELECT medicine_name, dosage, duration
         FROM prescription_items
         WHERE prescription_id = ?`,
        [row.id]
      );

      row.medicines = items;
    }

    res.json(rows);

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Could not load prescriptions"
    });
  }
});

// Admin summary
app.get(
  "/api/admin/summary",
  authenticate,
  allowRoles("admin"),
  async (_req, res) => {
    try {
      const [[users]] = await pool.query(
        "SELECT COUNT(*) AS totalUsers FROM users"
      );

      const [[appointments]] = await pool.query(
        "SELECT COUNT(*) AS totalAppointments FROM appointments"
      );

      const [[doctors]] = await pool.query(
        "SELECT COUNT(*) AS totalDoctors FROM users WHERE role = 'doctor'"
      );

      const [[patients]] = await pool.query(
        "SELECT COUNT(*) AS totalPatients FROM users WHERE role = 'patient'"
      );

      res.json({
        ...users,
        ...appointments,
        ...doctors,
        ...patients
      });

    } catch (error) {
      console.error(error);

      res.status(500).json({
        message: "Could not load admin summary"
      });
    }
  }
);

// Error handler
app.use((err, _req, res, _next) => {
  console.error(err);

  res.status(500).json({
    message: "Unexpected server error"
  });
});

// Start server
const port = process.env.PORT || 5000;

app.listen(port, () => {
  console.log(`Hospital API running on http://localhost:${port}`);
});































// import express from "express";
// import cors from "cors";
// import dotenv from "dotenv";
// import bcrypt from "bcryptjs";
// import jwt from "jsonwebtoken";
// import pool from "./db.js";
// import { authenticate, allowRoles } from "./middleware.js";

// dotenv.config();

// const app = express();

// app.use(
//   cors({
//     origin: process.env.CLIENT_ORIGIN || "http://localhost:5173"
//   })
// );

// app.use(express.json());

// // Health check
// app.get("/api/health", (_req, res) => {
//   res.json({
//     status: "ok",
//     service: "smart-hospital-api"
//   });
// });

// // Register patient or doctor
// app.post("/api/auth/register", async (req, res) => {
//   const {
//     name,
//     email,
//     password,
//     role = "patient",
//     specialization,
//     qualification
//   } = req.body;

//   if (!name || !email || !password) {
//     return res.status(400).json({
//       message: "Name, email and password are required"
//     });
//   }

//   if (!["patient", "doctor"].includes(role)) {
//     return res.status(400).json({
//       message: "Invalid registration role"
//     });
//   }

//   if (password.length < 8) {
//     return res.status(400).json({
//       message: "Password must be at least 8 characters"
//     });
//   }

//   if (role === "doctor" && !specialization?.trim()) {
//     return res.status(400).json({
//       message: "Doctor specialization is required"
//     });
//   }

//   let conn;

//   try {
//     conn = await pool.getConnection();

//     const hash = await bcrypt.hash(password, 12);

//     await conn.beginTransaction();

//     const [result] = await conn.execute(
//       `INSERT INTO users
//        (name, email, password_hash, role)
//        VALUES (?, ?, ?, ?)`,
//       [
//         name.trim(),
//         email.trim().toLowerCase(),
//         hash,
//         role
//       ]
//     );

//     const userId = result.insertId;

//     // Automatically create doctor profile
//     if (role === "doctor") {
//       await conn.execute(
//         `INSERT INTO doctors
//          (user_id, specialization, qualification)
//          VALUES (?, ?, ?)`,
//         [
//           userId,
//           specialization.trim(),
//           qualification?.trim() || null
//         ]
//       );
//     }

//     await conn.commit();

//     res.status(201).json({
//       message: "Account created successfully",
//       userId
//     });

//   } catch (error) {
//     if (conn) await conn.rollback();

//     if (error.code === "ER_DUP_ENTRY") {
//       return res.status(409).json({
//         message: "Email already registered"
//       });
//     }

//     console.error(error);

//     res.status(500).json({
//       message: "Server error"
//     });

//   } finally {
//     if (conn) conn.release();
//   }
// });

// // Login
// app.post("/api/auth/login", async (req, res) => {
//   try {
//     const { email, password } = req.body;

//     const [rows] = await pool.execute(
//       `SELECT id, name, email, password_hash, role
//        FROM users WHERE email = ?`,
//       [(email || "").trim().toLowerCase()]
//     );

//     if (
//       !rows.length ||
//       !(await bcrypt.compare(password || "", rows[0].password_hash))
//     ) {
//       return res.status(401).json({
//         message: "Invalid email or password"
//       });
//     }

//     const user = rows[0];

//     const token = jwt.sign(
//       {
//         id: user.id,
//         name: user.name,
//         email: user.email,
//         role: user.role
//       },
//       process.env.JWT_SECRET,
//       { expiresIn: "8h" }
//     );

//     res.json({
//       token,
//       user: {
//         id: user.id,
//         name: user.name,
//         email: user.email,
//         role: user.role
//       }
//     });

//   } catch (error) {
//     console.error(error);
//     res.status(500).json({
//       message: "Server error"
//     });
//   }
// });

// // Get all doctors
// app.get("/api/doctors", async (_req, res) => {
//   try {
//     const [rows] = await pool.execute(
//       `SELECT u.id, u.name, d.specialization, d.qualification
//        FROM users u
//        JOIN doctors d ON d.user_id = u.id
//        WHERE u.role = 'doctor'
//        ORDER BY u.name`
//     );

//     res.json(rows);

//   } catch (error) {
//     console.error(error);
//     res.status(500).json({
//       message: "Could not load doctors"
//     });
//   }
// });

// // Book appointment
// app.post(
//   "/api/appointments",
//   authenticate,
//   allowRoles("patient"),
//   async (req, res) => {
//     try {
//       const { doctorId, appointmentAt, reason } = req.body;

//       if (!doctorId || !appointmentAt) {
//         return res.status(400).json({
//           message: "Doctor and appointment date are required"
//         });
//       }

//       const date = new Date(appointmentAt);

//       if (Number.isNaN(date.getTime()) || date <= new Date()) {
//         return res.status(400).json({
//           message: "Choose a future appointment date"
//         });
//       }

//       const [doctor] = await pool.execute(
//         "SELECT user_id FROM doctors WHERE user_id = ?",
//         [doctorId]
//       );

//       if (!doctor.length) {
//         return res.status(404).json({
//           message: "Doctor not found"
//         });
//       }

//       const [result] = await pool.execute(
//         `INSERT INTO appointments
//          (patient_id, doctor_id, appointment_at, reason)
//          VALUES (?, ?, ?, ?)`,
//         [req.user.id, doctorId, date, reason || null]
//       );

//       res.status(201).json({
//         message: "Appointment requested",
//         appointmentId: result.insertId
//       });

//     } catch (error) {
//       console.error(error);
//       res.status(500).json({
//         message: "Server error"
//       });
//     }
//   }
// );

// // Get appointments
// app.get("/api/appointments", authenticate, async (req, res) => {
//   try {
//     let sql = `
//       SELECT
//         a.id,
//         a.appointment_at,
//         a.status,
//         a.reason,
//         p.name AS patient_name,
//         d.name AS doctor_name
//       FROM appointments a
//       JOIN users p ON p.id = a.patient_id
//       JOIN users d ON d.id = a.doctor_id
//     `;

//     const args = [];

//     if (req.user.role === "patient") {
//       sql += " WHERE a.patient_id = ?";
//       args.push(req.user.id);
//     }

//     if (req.user.role === "doctor") {
//       sql += " WHERE a.doctor_id = ?";
//       args.push(req.user.id);
//     }

//     sql += " ORDER BY a.appointment_at DESC";

//     const [rows] = await pool.execute(sql, args);

//     res.json(rows);

//   } catch (error) {
//     console.error(error);
//     res.status(500).json({
//       message: "Could not load appointments"
//     });
//   }
// });

// // Update appointment status
// app.patch(
//   "/api/appointments/:id/status",
//   authenticate,
//   allowRoles("doctor", "admin"),
//   async (req, res) => {
//     try {
//       const { status } = req.body;

//       if (!["approved", "rejected", "completed"].includes(status)) {
//         return res.status(400).json({
//           message: "Invalid status"
//         });
//       }

//       const [result] = await pool.execute(
//         `UPDATE appointments
//          SET status = ?
//          WHERE id = ?
//          AND (? = 'admin' OR doctor_id = ?)`,
//         [status, req.params.id, req.user.role, req.user.id]
//       );

//       if (!result.affectedRows) {
//         return res.status(404).json({
//           message: "Appointment not found"
//         });
//       }

//       res.json({
//         message: "Appointment updated"
//       });

//     } catch (error) {
//       console.error(error);
//       res.status(500).json({
//         message: "Could not update appointment"
//       });
//     }
//   }
// );

// // Create medical record
// app.post(
//   "/api/medical-records",
//   authenticate,
//   allowRoles("doctor"),
//   async (req, res) => {
//     try {
//       const { patientId, title, notes } = req.body;

//       if (!patientId || !title) {
//         return res.status(400).json({
//           message: "Patient and title are required"
//         });
//       }

//       const [result] = await pool.execute(
//         `INSERT INTO medical_records
//          (patient_id, doctor_id, title, notes)
//          VALUES (?, ?, ?, ?)`,
//         [patientId, req.user.id, title, notes || null]
//       );

//       res.status(201).json({
//         message: "Medical record saved",
//         recordId: result.insertId
//       });

//     } catch (error) {
//       console.error(error);
//       res.status(500).json({
//         message: "Could not save medical record"
//       });
//     }
//   }
// );

// // Get medical records
// app.get("/api/medical-records", authenticate, async (req, res) => {
//   try {
//     let sql = `
//       SELECT
//         m.id,
//         m.title,
//         m.notes,
//         m.created_at,
//         p.name AS patient_name,
//         d.name AS doctor_name
//       FROM medical_records m
//       JOIN users p ON p.id = m.patient_id
//       JOIN users d ON d.id = m.doctor_id
//     `;

//     const args = [];

//     if (req.user.role === "patient") {
//       sql += " WHERE m.patient_id = ?";
//       args.push(req.user.id);
//     }

//     if (req.user.role === "doctor") {
//       sql += " WHERE m.doctor_id = ?";
//       args.push(req.user.id);
//     }

//     sql += " ORDER BY m.created_at DESC";

//     const [rows] = await pool.execute(sql, args);

//     res.json(rows);

//   } catch (error) {
//     console.error(error);
//     res.status(500).json({
//       message: "Could not load medical records"
//     });
//   }
// });

// // Create prescription
// app.post(
//   "/api/prescriptions",
//   authenticate,
//   allowRoles("doctor"),
//   async (req, res) => {
//     const {
//       patientId,
//       appointmentId,
//       diagnosis,
//       medicines
//     } = req.body;

//     if (
//       !patientId ||
//       !diagnosis ||
//       !Array.isArray(medicines) ||
//       !medicines.length
//     ) {
//       return res.status(400).json({
//         message: "Patient, diagnosis and at least one medicine are required"
//       });
//     }

//     let conn;

//     try {
//       conn = await pool.getConnection();

//       await conn.beginTransaction();

//       const [result] = await conn.execute(
//         `INSERT INTO prescriptions
//          (patient_id, doctor_id, appointment_id, diagnosis)
//          VALUES (?, ?, ?, ?)`,
//         [
//           patientId,
//           req.user.id,
//           appointmentId || null,
//           diagnosis
//         ]
//       );

//       for (const med of medicines) {
//         if (!med.name?.trim()) {
//           throw new Error("Each medicine needs a name");
//         }

//         await conn.execute(
//           `INSERT INTO prescription_items
//            (prescription_id, medicine_name, dosage, duration)
//            VALUES (?, ?, ?, ?)`,
//           [
//             result.insertId,
//             med.name.trim(),
//             med.dosage || null,
//             med.duration || null
//           ]
//         );
//       }

//       await conn.commit();

//       res.status(201).json({
//         message: "Prescription created",
//         prescriptionId: result.insertId
//       });

//     } catch (error) {
//       if (conn) await conn.rollback();

//       console.error(error);

//       res.status(400).json({
//         message: error.message || "Could not save prescription"
//       });

//     } finally {
//       if (conn) conn.release();
//     }
//   }
// );

// // Get prescriptions
// app.get("/api/prescriptions", authenticate, async (req, res) => {
//   try {
//     let where = "";
//     const args = [];

//     if (req.user.role === "patient") {
//       where = "WHERE p.patient_id = ?";
//       args.push(req.user.id);
//     }

//     if (req.user.role === "doctor") {
//       where = "WHERE p.doctor_id = ?";
//       args.push(req.user.id);
//     }

//     const [rows] = await pool.execute(
//       `SELECT
//          p.id,
//          p.diagnosis,
//          p.created_at,
//          pat.name AS patient_name,
//          doc.name AS doctor_name
//        FROM prescriptions p
//        JOIN users pat ON pat.id = p.patient_id
//        JOIN users doc ON doc.id = p.doctor_id
//        ${where}
//        ORDER BY p.created_at DESC`,
//       args
//     );

//     for (const row of rows) {
//       const [items] = await pool.execute(
//         `SELECT medicine_name, dosage, duration
//          FROM prescription_items
//          WHERE prescription_id = ?`,
//         [row.id]
//       );

//       row.medicines = items;
//     }

//     res.json(rows);

//   } catch (error) {
//     console.error(error);
//     res.status(500).json({
//       message: "Could not load prescriptions"
//     });
//   }
// });

// // Admin summary
// app.get(
//   "/api/admin/summary",
//   authenticate,
//   allowRoles("admin"),
//   async (_req, res) => {
//     try {
//       const [[users]] = await pool.query(
//         "SELECT COUNT(*) AS totalUsers FROM users"
//       );

//       const [[appointments]] = await pool.query(
//         "SELECT COUNT(*) AS totalAppointments FROM appointments"
//       );

//       const [[doctors]] = await pool.query(
//         "SELECT COUNT(*) AS totalDoctors FROM users WHERE role = 'doctor'"
//       );

//       const [[patients]] = await pool.query(
//         "SELECT COUNT(*) AS totalPatients FROM users WHERE role = 'patient'"
//       );

//       res.json({
//         ...users,
//         ...appointments,
//         ...doctors,
//         ...patients
//       });

//     } catch (error) {
//       console.error(error);
//       res.status(500).json({
//         message: "Could not load admin summary"
//       });
//     }
//   }
// );

// // Error handler
// app.use((err, _req, res, _next) => {
//   console.error(err);

//   res.status(500).json({
//     message: "Unexpected server error"
//   });
// });

// // Start server
// const port = process.env.PORT || 5000;

// app.listen(port, () => {
//   console.log(`Hospital API running on http://localhost:${port}`);
// });
