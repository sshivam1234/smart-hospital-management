
import React, { useEffect, useState } from "react";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

async function request(path, options = {}, token) {
  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.message || "Request failed");
  }

  return data;
}

export default function App() {
  const [token, setToken] = useState(localStorage.getItem("token") || "");
  const [user, setUser] = useState(
    JSON.parse(localStorage.getItem("user") || "null")
  );

  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("patient");
  const [specialization, setSpecialization] = useState("");
  const [qualification, setQualification] = useState("");

  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [records, setRecords] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);

  const [doctorId, setDoctorId] = useState("");
  const [appointmentAt, setAppointmentAt] = useState("");
  const [reason, setReason] = useState("");

  // Medical record form
  const [patientId, setPatientId] = useState("");
  const [recordTitle, setRecordTitle] = useState("");
  const [recordNotes, setRecordNotes] = useState("");

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [activeSection, setActiveSection] = useState("overview");

  async function load() {
    if (!token) return;

    const [d, a, r, p] = await Promise.all([
      request("/api/doctors"),
      request("/api/appointments", {}, token),
      request("/api/medical-records", {}, token),
      request("/api/prescriptions", {}, token),
    ]);

    setDoctors(d);
    setAppointments(a);
    setRecords(r);
    setPrescriptions(p);

    if (user?.role === "doctor") {
      const patientList = await request("/api/patients", {}, token);
      setPatients(patientList);
    }
  }

  useEffect(() => {
    if (token) {
      load().catch((err) => setError(err.message));
    }
  }, [token]);

  async function auth(e) {
    e.preventDefault();
    setError("");
    setMessage("");

    try {
      if (mode === "register") {
        const body = { name, email, password, role };

        if (role === "doctor") {
          body.specialization = specialization;
          body.qualification = qualification;
        }

        await request("/api/auth/register", {
          method: "POST",
          body: JSON.stringify(body),
        });

        setMessage("Account created successfully. Please sign in.");
        setMode("login");
        return;
      }

      const data = await request("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });

      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));

      setToken(data.token);
      setUser(data.user);
      setMessage("Welcome back!");
    } catch (err) {
      setError(err.message);
    }
  }

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    setToken("");
    setUser(null);
    setAppointments([]);
    setRecords([]);
    setPrescriptions([]);
    setPatients([]);
    setMessage("");
    setError("");
  }

  async function book(e) {
    e.preventDefault();
    setError("");
    setMessage("");

    try {
      await request(
        "/api/appointments",
        {
          method: "POST",
          body: JSON.stringify({
            doctorId: Number(doctorId),
            appointmentAt,
            reason,
          }),
        },
        token
      );

      setMessage("Appointment request submitted successfully.");
      setReason("");
      setDoctorId("");
      setAppointmentAt("");
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function updateStatus(id, status) {
    setError("");
    setMessage("");

    try {
      await request(
        `/api/appointments/${id}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ status }),
        },
        token
      );

      setMessage("Appointment status updated.");
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function createMedicalRecord(e) {
    e.preventDefault();
    setError("");
    setMessage("");

    try {
      await request(
        "/api/medical-records",
        {
          method: "POST",
          body: JSON.stringify({
            patientId: Number(patientId),
            title: recordTitle,
            notes: recordNotes,
          }),
        },
        token
      );

      setMessage("Medical record saved successfully!");
      setPatientId("");
      setRecordTitle("");
      setRecordNotes("");

      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  function navigateTo(section) {
    setActiveSection(section);
    document.getElementById(section)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  if (!token) {
    return (
      <main className="auth">
        <section className="auth-card">
          <div className="brand-mark">✚</div>
          <p className="eyebrow">CAREBRIDGE HEALTH</p>

          <h1>
            {mode === "login" ? "Welcome back" : "Create your account"}
          </h1>

          <p className="muted">
            A simple hospital management demo portal.
          </p>

          <form onSubmit={auth}>
            {mode === "register" && (
              <>
                <label>
                  Full name
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </label>

                <label>
                  Account type
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                  >
                    <option value="patient">Patient</option>
                    <option value="doctor">Doctor</option>
                  </select>
                </label>

                {role === "doctor" && (
                  <>
                    <label>
                      Specialization
                      <input
                        value={specialization}
                        onChange={(e) => setSpecialization(e.target.value)}
                        placeholder="Example: Cardiologist"
                        required
                      />
                    </label>

                    <label>
                      Qualification
                      <input
                        value={qualification}
                        onChange={(e) => setQualification(e.target.value)}
                        placeholder="Example: MBBS, MD"
                        required
                      />
                    </label>
                  </>
                )}
              </>
            )}

            <label>
              Email
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>

            <label>
              Password
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength="8"
                required
              />
            </label>

            <button className="primary">
              {mode === "login" ? "Sign in" : "Create account"}
            </button>
          </form>

          <p className="switch">
            {mode === "login" ? "New here?" : "Already registered?"}{" "}
            <button
              className="link"
              onClick={() => {
                setMode(mode === "login" ? "register" : "login");
                setError("");
                setMessage("");
              }}
            >
              {mode === "login" ? "Create an account" : "Sign in"}
            </button>
          </p>

          {error && <p className="error">{error}</p>}
          {message && <p className="success">{message}</p>}
        </section>
      </main>
    );
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <span>✚</span>
          <div>
            CareBridge
            <small>HOSPITAL PORTAL</small>
          </div>
        </div>

        <p className="nav-label">WORKSPACE</p>

        <a
          href="#overview"
          className={activeSection === "overview" ? "active" : ""}
          onClick={(e) => {
            e.preventDefault();
            navigateTo("overview");
          }}
        >
          ▦ Overview
        </a>

        <a
          href="#appointments"
          className={activeSection === "appointments" ? "active" : ""}
          onClick={(e) => {
            e.preventDefault();
            navigateTo("appointments");
          }}
        >
          ▣ Appointments
        </a>

        <a
          href="#medical-records"
          className={activeSection === "medical-records" ? "active" : ""}
          onClick={(e) => {
            e.preventDefault();
            navigateTo("medical-records");
          }}
        >
          ♡ Medical records
        </a>

        <a
          href="#prescriptions"
          className={activeSection === "prescriptions" ? "active" : ""}
          onClick={(e) => {
            e.preventDefault();
            navigateTo("prescriptions");
          }}
        >
          ✚ Prescriptions
        </a>

        <div className="side-bottom">
          <div className="avatar">{user?.name?.[0] || "U"}</div>

          <div>
            <b>{user?.name}</b>
            <small>{user?.role}</small>
          </div>

          <button onClick={logout} title="Sign out">
            ↗
          </button>
        </div>
      </aside>

      <main className="content">
        <header id="overview">
          <div>
            <p className="eyebrow">CARE MANAGEMENT</p>
            <h1>Good day, {user?.name?.split(" ")[0]} 👋</h1>
            <p className="muted">
              Here is your hospital activity overview.
            </p>
          </div>

          <span className="role-pill">{user?.role}</span>
        </header>

        {error && <p className="error">{error}</p>}
        {message && <p className="success">{message}</p>}

        <section className="stats">
          <article>
            <span>Appointments</span>
            <strong>{appointments.length}</strong>
            <small>All your appointments</small>
          </article>

          <article>
            <span>Medical records</span>
            <strong>{records.length}</strong>
            <small>Available records</small>
          </article>

          <article>
            <span>Prescriptions</span>
            <strong>{prescriptions.length}</strong>
            <small>Issued prescriptions</small>
          </article>
        </section>

        {user?.role === "patient" && (
          <section className="panel">
            <div className="panel-head">
              <div>
                <p className="eyebrow">CARE SERVICES</p>
                <h2>Book an appointment</h2>
              </div>
              <span className="soft-icon">＋</span>
            </div>

            <form className="booking" onSubmit={book}>
              <label>
                Choose doctor
                <select
                  required
                  value={doctorId}
                  onChange={(e) => setDoctorId(e.target.value)}
                >
                  <option value="">Select a doctor</option>
                  {doctors.map((d) => (
                    <option value={d.id} key={d.id}>
                      {d.name} · {d.specialization}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Date and time
                <input
                  type="datetime-local"
                  required
                  value={appointmentAt}
                  onChange={(e) => setAppointmentAt(e.target.value)}
                />
              </label>

              <label>
                Reason
                <input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Brief reason for visit"
                />
              </label>

              <button className="primary">Request appointment</button>
            </form>
          </section>
        )}

        {user?.role === "doctor" && (
          <section className="panel">
            <div className="panel-head">
              <div>
                <p className="eyebrow">PATIENT CARE</p>
                <h2>Create Medical Record</h2>
              </div>
              <span className="soft-icon">＋</span>
            </div>

            <form className="booking" onSubmit={createMedicalRecord}>
              <label>
                Select patient
                <select
                  required
                  value={patientId}
                  onChange={(e) => setPatientId(e.target.value)}
                >
                  <option value="">Choose a patient</option>
                  {patients.map((p) => (
                    <option value={p.id} key={p.id}>
                      {p.name} · {p.email}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Diagnosis / Record Title
                <input
                  value={recordTitle}
                  onChange={(e) => setRecordTitle(e.target.value)}
                  placeholder="Example: General health checkup"
                  required
                />
              </label>

              <label>
                Treatment Notes
                <textarea
                  value={recordNotes}
                  onChange={(e) => setRecordNotes(e.target.value)}
                  placeholder="Enter diagnosis details and treatment notes"
                  rows="4"
                />
              </label>

              <button className="primary">Save Medical Record</button>
            </form>
          </section>
        )}

        <section className="panel" id="appointments">
          <div className="panel-head">
            <div>
              <p className="eyebrow">SCHEDULE</p>
              <h2>Appointments</h2>
            </div>
            <span className="count">{appointments.length} total</span>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Patient</th>
                  <th>Doctor</th>
                  <th>Date</th>
                  <th>Status</th>
                  {user?.role === "doctor" && <th>Action</th>}
                </tr>
              </thead>

              <tbody>
                {appointments.map((a) => (
                  <tr key={a.id}>
                    <td>{a.patient_name}</td>
                    <td>{a.doctor_name}</td>
                    <td>{new Date(a.appointment_at).toLocaleString()}</td>
                    <td>
                      <span className={`status ${a.status}`}>
                        {a.status}
                      </span>
                    </td>

                    {user?.role === "doctor" && (
                      <td>
                        <select
                          value={a.status}
                          onChange={(e) =>
                            updateStatus(a.id, e.target.value)
                          }
                        >
                          <option value="requested">requested</option>
                          <option value="approved">approved</option>
                          <option value="rejected">rejected</option>
                          <option value="completed">completed</option>
                        </select>
                      </td>
                    )}
                  </tr>
                ))}

                {!appointments.length && (
                  <tr>
                    <td colSpan="5" className="empty">
                      No appointments yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <div className="two-col">
          <section className="panel" id="medical-records">
            <div className="panel-head">
              <div>
                <p className="eyebrow">HEALTH HISTORY</p>
                <h2>Medical records</h2>
              </div>
            </div>

            {records.map((r) => (
              <div className="list-item" key={r.id}>
                <b>{r.title}</b>
                <p>{r.notes}</p>
                <small>
                  {r.patient_name} ·{" "}
                  {new Date(r.created_at).toLocaleDateString()}
                </small>
              </div>
            ))}

            {!records.length && (
              <p className="empty">No records available.</p>
            )}
          </section>

          <section className="panel" id="prescriptions">
            <div className="panel-head">
              <div>
                <p className="eyebrow">TREATMENT</p>
                <h2>Prescriptions</h2>
              </div>
            </div>

            {prescriptions.map((p) => (
              <div className="list-item" key={p.id}>
                <b>{p.diagnosis}</b>
                <p>
                  {p.medicines
                    .map(
                      (m) =>
                        `${m.medicine_name} (${m.dosage || "—"})`
                    )
                    .join(", ")}
                </p>
                <small>
                  Dr. {p.doctor_name} ·{" "}
                  {new Date(p.created_at).toLocaleDateString()}
                </small>
              </div>
            ))}

            {!prescriptions.length && (
              <p className="empty">No prescriptions available.</p>
            )}
          </section>
        </div>

        <footer>
          CareBridge demo · Use synthetic data only · Not for clinical
          decision-making
        </footer>
      </main>
    </div>
  );
}




































// import React, { useEffect, useState } from "react";

// const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

// async function request(path, options = {}, token) {
//   const res = await fetch(`${API}${path}`, {
//     ...options,
//     headers: {
//       "Content-Type": "application/json",
//       ...(token ? { Authorization: `Bearer ${token}` } : {}),
//       ...(options.headers || {})
//     }
//   });

//   const data = await res.json().catch(() => ({}));

//   if (!res.ok) {
//     throw new Error(data.message || "Request failed");
//   }

//   return data;
// }

// export default function App() {
//   const [token, setToken] = useState(
//     localStorage.getItem("token") || ""
//   );

//   const [user, setUser] = useState(
//     JSON.parse(localStorage.getItem("user") || "null")
//   );

//   const [mode, setMode] = useState("login");

//   const [email, setEmail] = useState("");
//   const [password, setPassword] = useState("");
//   const [name, setName] = useState("");
//   const [role, setRole] = useState("patient");

//   const [specialization, setSpecialization] = useState("");
//   const [qualification, setQualification] = useState("");

//   const [doctors, setDoctors] = useState([]);
//   const [appointments, setAppointments] = useState([]);
//   const [records, setRecords] = useState([]);
//   const [prescriptions, setPrescriptions] = useState([]);

//   const [doctorId, setDoctorId] = useState("");
//   const [appointmentAt, setAppointmentAt] = useState("");
//   const [reason, setReason] = useState("");

//   const [message, setMessage] = useState("");
//   const [error, setError] = useState("");

//   const [activeSection, setActiveSection] = useState("overview");

//   // Sidebar navigation
//   function navigateTo(section) {
//     setActiveSection(section);

//     document.getElementById(section)?.scrollIntoView({
//       behavior: "smooth",
//       block: "start"
//     });
//   }

//   // Load dashboard data
//   async function load() {
//     if (!token) return;

//     const [d, a, r, p] = await Promise.all([
//       request("/api/doctors"),
//       request("/api/appointments", {}, token),
//       request("/api/medical-records", {}, token),
//       request("/api/prescriptions", {}, token)
//     ]);

//     setDoctors(d);
//     setAppointments(a);
//     setRecords(r);
//     setPrescriptions(p);
//   }

//   useEffect(() => {
//     if (token) {
//       load().catch((e) => setError(e.message));
//     }
//   }, [token]);

//   // Login and registration
//   async function auth(e) {
//     e.preventDefault();
//     setError("");
//     setMessage("");

//     try {
//       if (mode === "register") {
//         const body = {
//           name,
//           email,
//           password,
//           role
//         };

//         if (role === "doctor") {
//           body.specialization = specialization;
//           body.qualification = qualification;
//         }

//         await request("/api/auth/register", {
//           method: "POST",
//           body: JSON.stringify(body)
//         });

//         setMessage("Account created successfully. Please sign in.");

//         setMode("login");
//         setName("");
//         setEmail("");
//         setPassword("");
//         setRole("patient");
//         setSpecialization("");
//         setQualification("");

//         return;
//       }

//       const data = await request("/api/auth/login", {
//         method: "POST",
//         body: JSON.stringify({ email, password })
//       });

//       localStorage.setItem("token", data.token);
//       localStorage.setItem("user", JSON.stringify(data.user));

//       setToken(data.token);
//       setUser(data.user);
//       setMessage("Welcome back.");

//     } catch (e) {
//       setError(e.message);
//     }
//   }

//   // Logout
//   function logout() {
//     localStorage.removeItem("token");
//     localStorage.removeItem("user");

//     setToken("");
//     setUser(null);

//     setDoctors([]);
//     setAppointments([]);
//     setRecords([]);
//     setPrescriptions([]);

//     setActiveSection("overview");
//     setMode("login");
//     setMessage("");
//     setError("");
//   }

//   // Book appointment
//   async function book(e) {
//     e.preventDefault();
//     setError("");
//     setMessage("");

//     try {
//       await request(
//         "/api/appointments",
//         {
//           method: "POST",
//           body: JSON.stringify({
//             doctorId: Number(doctorId),
//             appointmentAt,
//             reason
//           })
//         },
//         token
//       );

//       setMessage("Appointment request submitted.");

//       setDoctorId("");
//       setAppointmentAt("");
//       setReason("");

//       await load();

//     } catch (e) {
//       setError(e.message);
//     }
//   }

//   // Update appointment status
//   async function updateStatus(id, status) {
//     setError("");
//     setMessage("");

//     try {
//       await request(
//         `/api/appointments/${id}/status`,
//         {
//           method: "PATCH",
//           body: JSON.stringify({ status })
//         },
//         token
//       );

//       setMessage("Appointment status updated.");
//       await load();

//     } catch (e) {
//       setError(e.message);
//     }
//   }

//   // Login / Registration page
//   if (!token) {
//     return (
//       <main className="auth">
//         <section className="auth-card">

//           <div className="brand-mark">✚</div>

//           <p className="eyebrow">CAREBRIDGE HEALTH</p>

//           <h1>
//             {mode === "login"
//               ? "Welcome back"
//               : "Create your account"}
//           </h1>

//           <p className="muted">
//             A simple hospital management demo portal.
//           </p>

//           <form onSubmit={auth}>

//             {mode === "register" && (
//               <>
//                 <label>
//                   Full name

//                   <input
//                     value={name}
//                     onChange={(e) => setName(e.target.value)}
//                     placeholder="Enter your full name"
//                     required
//                   />
//                 </label>

//                 <label>
//                   Account type

//                   <select
//                     value={role}
//                     onChange={(e) => {
//                       setRole(e.target.value);
//                       setSpecialization("");
//                       setQualification("");
//                     }}
//                   >
//                     <option value="patient">Patient</option>
//                     <option value="doctor">Doctor</option>
//                   </select>
//                 </label>

//                 {role === "doctor" && (
//                   <>
//                     <label>
//                       Specialization

//                       <select
//                         value={specialization}
//                         onChange={(e) =>
//                           setSpecialization(e.target.value)
//                         }
//                         required
//                       >
//                         <option value="">
//                           Select specialization
//                         </option>

//                         <option value="General Physician">
//                           General Physician
//                         </option>

//                         <option value="Cardiologist">
//                           Cardiologist
//                         </option>

//                         <option value="Dermatologist">
//                           Dermatologist
//                         </option>

//                         <option value="Dentist">
//                           Dentist
//                         </option>

//                         <option value="Neurologist">
//                           Neurologist
//                         </option>

//                         <option value="Orthopedic">
//                           Orthopedic
//                         </option>

//                         <option value="Pediatrician">
//                           Pediatrician
//                         </option>

//                         <option value="Gynecologist">
//                           Gynecologist
//                         </option>
//                       </select>
//                     </label>

//                     <label>
//                       Qualification

//                       <input
//                         value={qualification}
//                         onChange={(e) =>
//                           setQualification(e.target.value)
//                         }
//                         placeholder="Example: MBBS, MD"
//                         required
//                       />
//                     </label>
//                   </>
//                 )}
//               </>
//             )}

//             <label>
//               Email

//               <input
//                 type="email"
//                 value={email}
//                 onChange={(e) => setEmail(e.target.value)}
//                 placeholder="Enter your email"
//                 required
//               />
//             </label>

//             <label>
//               Password

//               <input
//                 type="password"
//                 value={password}
//                 onChange={(e) => setPassword(e.target.value)}
//                 placeholder="Minimum 8 characters"
//                 minLength="8"
//                 required
//               />
//             </label>

//             <button className="primary" type="submit">
//               {mode === "login" ? "Sign in" : "Create account"}
//             </button>

//           </form>

//           <p className="switch">
//             {mode === "login"
//               ? "New here?"
//               : "Already registered?"}

//             <button
//               className="link"
//               type="button"
//               onClick={() => {
//                 setMode(mode === "login" ? "register" : "login");
//                 setError("");
//                 setMessage("");
//               }}
//             >
//               {mode === "login"
//                 ? "Create an account"
//                 : "Sign in"}
//             </button>
//           </p>

//           {error && <p className="error">{error}</p>}
//           {message && <p className="success">{message}</p>}

//         </section>
//       </main>
//     );
//   }

//   // Main dashboard
//   return (
//     <div className="app">

//       {/* Sidebar */}
//       <aside className="sidebar">

//         <div className="brand">
//           <span>✚</span>

//           <div>
//             CareBridge
//             <small>HOSPITAL PORTAL</small>
//           </div>
//         </div>

//         <p className="nav-label">WORKSPACE</p>

//         {[
//           { id: "overview", label: "▦ Overview" },
//           { id: "appointments", label: "▣ Appointments" },
//           { id: "medical-records", label: "♡ Medical records" },
//           { id: "prescriptions", label: "✚ Prescriptions" }
//         ].map((item) => (
//           <a
//             key={item.id}
//             href={`#${item.id}`}
//             className={
//               activeSection === item.id ? "active" : ""
//             }
//             onClick={(e) => {
//               e.preventDefault();
//               navigateTo(item.id);
//             }}
//           >
//             {item.label}
//           </a>
//         ))}

//         <div className="side-bottom">

//           <div className="avatar">
//             {user?.name?.[0] || "U"}
//           </div>

//           <div>
//             <b>{user?.name}</b>
//             <small>{user?.role}</small>
//           </div>

//           <button onClick={logout} title="Sign out">
//             ↗
//           </button>

//         </div>

//       </aside>

//       {/* Main content */}
//       <main className="content">

//         {/* Overview */}
//         <header id="overview">

//           <div>
//             <p className="eyebrow">
//               CARE MANAGEMENT
//             </p>

//             <h1>
//               Good day, {user?.name?.split(" ")[0]} 👋
//             </h1>

//             <p className="muted">
//               Here is your hospital activity overview.
//             </p>
//           </div>

//           <span className="role-pill">
//             {user?.role}
//           </span>

//         </header>

//         {error && <p className="error">{error}</p>}
//         {message && <p className="success">{message}</p>}

//         {/* Statistics */}
//         <section className="stats">

//           <article>
//             <span>Appointments</span>
//             <strong>{appointments.length}</strong>
//             <small>All your appointments</small>
//           </article>

//           <article>
//             <span>Medical records</span>
//             <strong>{records.length}</strong>
//             <small>Available records</small>
//           </article>

//           <article>
//             <span>Prescriptions</span>
//             <strong>{prescriptions.length}</strong>
//             <small>Issued prescriptions</small>
//           </article>

//         </section>

//         {/* Patient appointment booking */}
//         {user?.role === "patient" && (
//           <section className="panel">

//             <div className="panel-head">
//               <div>
//                 <p className="eyebrow">CARE SERVICES</p>
//                 <h2>Book an appointment</h2>
//               </div>

//               <span className="soft-icon">＋</span>
//             </div>

//             <form className="booking" onSubmit={book}>

//               <label>
//                 Choose doctor

//                 <select
//                   required
//                   value={doctorId}
//                   onChange={(e) => setDoctorId(e.target.value)}
//                 >
//                   <option value="">Select a doctor</option>

//                   {doctors.map((d) => (
//                     <option value={d.id} key={d.id}>
//                       {d.name} · {d.specialization}
//                     </option>
//                   ))}

//                 </select>
//               </label>

//               <label>
//                 Date and time

//                 <input
//                   type="datetime-local"
//                   required
//                   value={appointmentAt}
//                   onChange={(e) =>
//                     setAppointmentAt(e.target.value)
//                   }
//                 />
//               </label>

//               <label>
//                 Reason

//                 <input
//                   value={reason}
//                   onChange={(e) => setReason(e.target.value)}
//                   placeholder="Brief reason for visit"
//                 />
//               </label>

//               <button className="primary" type="submit">
//                 Request appointment
//               </button>

//             </form>

//           </section>
//         )}

//         {/* Appointments */}
//         <section className="panel" id="appointments">

//           <div className="panel-head">
//             <div>
//               <p className="eyebrow">SCHEDULE</p>
//               <h2>Appointments</h2>
//             </div>

//             <span className="count">
//               {appointments.length} total
//             </span>
//           </div>

//           <div className="table-wrap">
//             <table>

//               <thead>
//                 <tr>
//                   <th>Patient</th>
//                   <th>Doctor</th>
//                   <th>Date</th>
//                   <th>Status</th>

//                   {user?.role !== "patient" && (
//                     <th>Action</th>
//                   )}
//                 </tr>
//               </thead>

//               <tbody>

//                 {appointments.map((a) => (
//                   <tr key={a.id}>

//                     <td>{a.patient_name}</td>
//                     <td>{a.doctor_name}</td>

//                     <td>
//                       {new Date(
//                         a.appointment_at
//                       ).toLocaleString()}
//                     </td>

//                     <td>
//                       <span className={`status ${a.status}`}>
//                         {a.status}
//                       </span>
//                     </td>

//                     {user?.role !== "patient" && (
//                       <td>
//                         <select
//                           value={a.status}
//                           onChange={(e) =>
//                             updateStatus(a.id, e.target.value)
//                           }
//                         >
//                           <option value="requested">
//                             requested
//                           </option>

//                           <option value="approved">
//                             approved
//                           </option>

//                           <option value="rejected">
//                             rejected
//                           </option>

//                           <option value="completed">
//                             completed
//                           </option>
//                         </select>
//                       </td>
//                     )}

//                   </tr>
//                 ))}

//                 {!appointments.length && (
//                   <tr>
//                     <td colSpan="5" className="empty">
//                       No appointments yet.
//                     </td>
//                   </tr>
//                 )}

//               </tbody>

//             </table>
//           </div>

//         </section>

//         {/* Medical records and prescriptions */}
//         <div className="two-col">

//           {/* Medical records */}
//           <section className="panel" id="medical-records">

//             <div className="panel-head">
//               <div>
//                 <p className="eyebrow">HEALTH HISTORY</p>
//                 <h2>Medical records</h2>
//               </div>
//             </div>

//             {records.map((r) => (
//               <div className="list-item" key={r.id}>

//                 <b>{r.title}</b>
//                 <p>{r.notes}</p>

//                 <small>
//                   {r.patient_name} ·{" "}
//                   {new Date(r.created_at).toLocaleDateString()}
//                 </small>

//               </div>
//             ))}

//             {!records.length && (
//               <p className="empty">
//                 No records available.
//               </p>
//             )}

//           </section>

//           {/* Prescriptions */}
//           <section className="panel" id="prescriptions">

//             <div className="panel-head">
//               <div>
//                 <p className="eyebrow">TREATMENT</p>
//                 <h2>Prescriptions</h2>
//               </div>
//             </div>

//             {prescriptions.map((p) => (
//               <div className="list-item" key={p.id}>

//                 <b>{p.diagnosis}</b>

//                 <p>
//                   {p.medicines
//                     .map(
//                       (m) =>
//                         `${m.medicine_name} (${m.dosage || "—"})`
//                     )
//                     .join(", ")}
//                 </p>

//                 <small>
//                   Dr. {p.doctor_name} ·{" "}
//                   {new Date(p.created_at).toLocaleDateString()}
//                 </small>

//               </div>
//             ))}

//             {!prescriptions.length && (
//               <p className="empty">
//                 No prescriptions available.
//               </p>
//             )}

//           </section>

//         </div>

//         <footer>
//           CareBridge demo · Use synthetic data only · Not for clinical decision-making
//         </footer>

//       </main>

//     </div>
//   );
// }






