import { useMemo, useState, FormEvent, useEffect, ChangeEvent, Dispatch, SetStateAction } from "react";
import {
  Routes,
  Route,
  Navigate,
  useNavigate,
  useLocation,
  Link,
} from "react-router-dom";
import type {
  Assignment,
  Competition,
  CompetitionEvent,
  MessageThread,
  StudentRecord,
  UserProfile,
} from "./types";
import {
  competitions as initialCompetitions,
  students as initialStudents,
  users as initialUsers,
} from "./data";
import { initializeStudents } from "./studentService";
import { messageService } from "./messageService";

function guessCategoryForEvent(name: string): string {
  const normalized = name.toLowerCase();
  if (/debate|elocution|speech|essay|poetry|drama|writing/.test(normalized)) {
    return 'English';
  }
  if (/science|quiz|biology|chemistry|physics|robotics/.test(normalized)) {
    return 'Science';
  }
  if (/math|mathematics|arithmetic|geometry/.test(normalized)) {
    return 'Math';
  }
  if (/dance|music|drawing|art|painting|drill/.test(normalized)) {
    return 'Arts';
  }
  return 'General';
}

function assignTeacherForCategory(category: string, users: UserProfile[]) {
  const normalized = category.toLowerCase();
  const teacherMatch = users.find(
    (user) =>
      user.role === 'teacher' &&
      user.subject?.toLowerCase() === normalized
  );

  if (teacherMatch) {
    return teacherMatch.id;
  }

  if (normalized.includes('english')) {
    return users.find((user) => user.role === 'teacher' && user.subject?.toLowerCase() === 'english')?.id;
  }
  if (normalized.includes('science') || normalized.includes('quiz')) {
    return users.find((user) => user.role === 'teacher' && user.subject?.toLowerCase() === 'science')?.id;
  }
  if (normalized.includes('math')) {
    return users.find((user) => user.role === 'teacher' && user.subject?.toLowerCase() === 'math')?.id;
  }

  return users.find((user) => user.role === 'teacher')?.id ?? '';
}

function parseCompetitionFromText(text: string): {
  name: string;
  hostSchool: string;
  date: string;
  venue: string;
  lastDate: string;
  events: Array<Partial<CompetitionEvent>>;
} {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const findLine = (matcher: RegExp) =>
    lines.find((line) => matcher.test(line)) ?? '';

  const competitionName = findLine(/competition|fest|tournament|championship/i);
  const hostSchool = findLine(/host|school|organized by/i);
  const dateLine = findLine(/\d{4}[-/]\d{2}[-/]\d{2}|\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4}/i);
  const submissionLine = findLine(/submission|due date|last date|deadline/i);
  const venueLine = findLine(/venue|location|ground|hall/i);

  const eventCandidates: Array<Partial<CompetitionEvent>> = [];
  lines.forEach((line) => {
    const hasEvent = /debate|quiz|science|english|math|dance|music|drawing|speech|art|poetry|elocution|tournament|quiz/i.test(line);
    if (hasEvent) {
      const name = line.replace(/\b(Submission deadline|Deadline|Last date|Date|Venue|Host|School|Organized by):?/gi, '').trim();
      const category = guessCategoryForEvent(name);
      const studentCountMatch = line.match(/(\d+)\s*(students|participants|members)/i);
      const studentCount = studentCountMatch ? Number(studentCountMatch[1]) : 4;
      const submissionDateMatch = line.match(/\d{4}[-/]\d{2}[-/]\d{2}|\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4}/i);
      eventCandidates.push({
        name: name || 'Unnamed Event',
        category,
        date: submissionDateMatch ? submissionDateMatch[0] : dateLine || '',
        studentCount,
        studentNames: 'Pending',
        submissionDate: submissionLine || dateLine || '',
        status: 'pending',
      });
    }
  });

  return {
    name: competitionName || 'New Competition',
    hostSchool: hostSchool || 'Your School',
    date: dateLine || '',
    venue: venueLine || 'Main Campus',
    lastDate: submissionLine || dateLine || '',
    events: eventCandidates,
  };
}

function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [competitions, setCompetitions] = useState<Competition[]>(
    initialCompetitions
  );
  const [users, setUsers] = useState<UserProfile[]>(initialUsers);
  const [parsedCompetitions, setParsedCompetitions] = useState<Competition[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>(() => {
    const stored = localStorage.getItem("smsss_students");
    return stored ? JSON.parse(stored) : initialStudents;
  });
  const [messageThreads, setMessageThreads] = useState<MessageThread[]>(() =>
    messageService.getAllThreads()
  );

  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    initializeStudents(initialStudents);

    const fetchBackendUsers = async () => {
      try {
        const response = await fetch('http://localhost:3001/api/users');
        if (response.ok) {
          const backendUsers: UserProfile[] = await response.json();
          setUsers((current) => {
            const existingEmails = new Set(current.map((user) => user.email));
            const merged = [...current];
            backendUsers.forEach((backendUser) => {
              if (!existingEmails.has(backendUser.email)) {
                merged.push(backendUser);
              }
            });
            return merged;
          });
        }
      } catch (error) {
        console.warn('Unable to load backend users:', error);
      }
    };

    fetchBackendUsers();

    const fetchBackendData = async () => {
      try {
        const competitionResponse = await fetch('http://localhost:3001/api/competitions');
        if (competitionResponse.ok) {
          const backendCompetitions: Competition[] = await competitionResponse.json();
          setParsedCompetitions(backendCompetitions);
        }

        const assignmentsResponse = await fetch('http://localhost:3001/api/assignments');
        if (assignmentsResponse.ok) {
          const backendAssignments: Assignment[] = await assignmentsResponse.json();
          setAssignments(backendAssignments);
        }
      } catch (error) {
        console.warn('Unable to load backend competitions or assignments:', error);
      }
    };

    fetchBackendData();

    const unsubscribe = messageService.subscribe((threads) => {
      setMessageThreads(threads);
    });
    return unsubscribe;
  }, []);

  const handleLogin = (email: string, password: string) => {
    const found = users.find(
      (item) => item.email === email && item.password === password
    );
    if (found) {
      setUser(found);
      const validRole = found.role === 'teacher' || found.role === 'student' ? found.role : undefined;
      messageService.setCurrentUser(found.id, validRole);

      // Save login credentials to backend for audit/logging
      fetch('http://localhost:3001/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      }).catch((err) =>
        console.log('Backend login log failed (server may not be running):', err)
      );

      navigate("/dashboard");
      return true;
    }
    return false;
  };

  const handleUserRegistered = (user: UserProfile) => {
    setUsers((current) => {
      const exists = current.some((item) => item.email === user.email);
      return exists ? current : [...current, user];
    });
  };

  const handleLogout = () => {
    setUser(null);
    messageService.setCurrentUser(null);
    navigate("/");
  };

  const createCompetition = (competition: Competition) => {
    setCompetitions((current) => [competition, ...current]);
  };

  const updateCompetition = (competition: Competition) => {
    setCompetitions((current) =>
      current.map((item) =>
        item.id === competition.id ? competition : item
      )
    );
  };

  const createParsedCompetition = async (competition: Competition) => {
    setParsedCompetitions((current) => [competition, ...current]);
    try {
      const response = await fetch('http://localhost:3001/api/competitions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(competition),
      });
      if (response.ok) {
        const savedCompetition = await response.json();
        setParsedCompetitions((current) =>
          current.map((item) => (item.id === competition.id ? savedCompetition : item))
        );
      }
    } catch (error) {
      console.warn('Failed to save parsed competition:', error);
    }
  };

  const updateParsedCompetition = async (competition: Competition) => {
    setParsedCompetitions((current) =>
      current.map((item) => (item.id === competition.id ? competition : item))
    );
    try {
      await fetch(`http://localhost:3001/api/competitions/${competition.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(competition),
      });
    } catch (error) {
      console.warn('Failed to update parsed competition:', error);
    }
  };

  const publishParsedCompetition = async (competitionId: string) => {
    setParsedCompetitions((current) =>
      current.map((item) =>
        item.id === competitionId ? { ...item, status: 'published' } : item
      )
    );
    try {
      await fetch(`http://localhost:3001/api/competitions/${competitionId}/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (error) {
      console.warn('Failed to publish competition:', error);
    }
  };

  const createAssignments = async (
    competitionId: string,
    teacherId: string,
    studentIds: string[]
  ) => {
    try {
      const response = await fetch('http://localhost:3001/api/assignments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ competitionId, teacherId, studentIds }),
      });
      if (response.ok) {
        const data = await response.json();
        setAssignments((current) => [...data.assignments, ...current]);
      }
    } catch (error) {
      console.warn('Failed to create assignments:', error);
    }
  };

  const downloadRoster = (competition: Competition) => {
    const headers = [
      "Competition",
      "Event",
      "Teacher",
      "Student Count",
      "Student Names",
    ];
    const rows = competition.events.map((event) => [
      competition.name,
      event.name,
      event.assignedTeacher ?? "Unassigned",
      String(event.studentCount),
      event.studentNames,
    ]);
    const csv = [
      headers.join(","),
      ...rows.map((row) =>
        row.map((value) => `"${value.replace(/"/g, '""')}"`)
          .join(",")
      ),
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${competition.name.replace(/\s+/g, "_")}_roster.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const coordinator = useMemo(() => user?.role === "coordinator", [user]);
  const teacher = useMemo(() => user?.role === "teacher", [user]);
  const student = useMemo(() => user?.role === "student", [user]);

  return (
    <Routes>
      <Route path="/" element={<LoginScreen onLogin={handleLogin} onRegister={handleUserRegistered} />} />
      <Route
        path="/dashboard/*"
        element={
          user ? (
            <main className="page-shell">
              <SideNav user={user} activePath={location.pathname} onLogout={handleLogout} />
              <div className="main-panel">
                <Routes>
                  <Route
                    index
                    element={
                      coordinator ? (
                        <CoordinatorDashboard
                          competitions={competitions}
                          users={users}
                          onExport={downloadRoster}
                          updateCompetition={updateCompetition}
                        />
                      ) : teacher ? (
                        <TeacherDashboard
                          competitions={competitions}
                          parsedCompetitions={parsedCompetitions}
                          assignments={assignments}
                          students={students}
                          user={user}
                          updateCompetition={updateCompetition}
                          createAssignments={createAssignments}
                          messageThreads={messageThreads}
                        />
                      ) : student ? (
                        <StudentProfile
                          user={user}
                          students={students}
                          messageThreads={messageThreads}
                          competitions={competitions}
                          parsedCompetitions={parsedCompetitions}
                          assignments={assignments}
                        />
                      ) : (
                        <ManagementOverview competitions={competitions} />
                      )
                    }
                  />
                  <Route
                    path="create"
                    element={
                      <CompetitionBuilder
                        competitions={competitions}
                        users={users}
                        createCompetition={createCompetition}
                        updateCompetition={updateCompetition}
                        parsedCompetitions={parsedCompetitions}
                        setParsedCompetitions={setParsedCompetitions}
                        updateParsedCompetition={updateParsedCompetition}
                        publishParsedCompetition={publishParsedCompetition}
                      />
                    }
                  />
                  <Route
                    path="messages"
                    element={
                      <MessagingHub
                        user={user}
                        students={students}
                        messageThreads={messageThreads}
                      />
                    }
                  />
                  <Route path="*" element={<Navigate to="/dashboard" replace />} />
                </Routes>
              </div>
            </main>
          ) : (
            <Navigate to="/" replace />
          )
        }
      />
    </Routes>
  );
}

function SideNav({
  user,
  onLogout,
  activePath,
}: {
  user: UserProfile;
  onLogout: () => void;
  activePath: string;
}) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <strong>Margaretian Talent Hub</strong>
        <span>Inter-School Competition System</span>
      </div>

      <div className="nav-group">
        <Link
          to="/dashboard"
          className={`nav-link ${activePath === "/dashboard" ? "active" : ""}`}
        >
          Dashboard
        </Link>
        <Link
          to="/dashboard/messages"
          className={`nav-link ${activePath.includes("messages") ? "active" : ""}`}
        >
          Messages
        </Link>
        {user.role === "coordinator" && (
          <Link
            to="/dashboard/create"
            className={`nav-link ${activePath.includes("create") ? "active" : ""}`}
          >
            Create Competition
          </Link>
        )}
      </div>

      <div className="sidebar-footer">
        <div className="user-chip">
          <span>{user.name}</span>
          <small>{user.role}</small>
        </div>
        <button className="secondary-button full-width" onClick={onLogout}>
          Sign out
        </button>
      </div>
    </aside>
  );
}

function LoginScreen({
  onLogin,
  onRegister,
}: {
  onLogin: (email: string, password: string) => boolean;
  onRegister: (user: UserProfile) => void;
}) {
  const [email, setEmail] = useState("aisha@stmargaret.edu");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [showRegister, setShowRegister] = useState(false);
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regError, setRegError] = useState("");
  const [regSuccess, setRegSuccess] = useState("");

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!email.trim() || !password.trim()) {
      setError("Email and password are required.");
      return;
    }
    const success = onLogin(email.trim(), password.trim());
    if (!success) {
      setError("Invalid credentials. Check the README for test accounts.");
      return;
    }
    setError("");
  };

  const handleRegister = async (event: FormEvent) => {
    event.preventDefault();
    setRegError("");
    setRegSuccess("");

    if (!regName.trim() || !regEmail.trim() || !regPassword.trim()) {
      setRegError("All fields are required.");
      return;
    }

    if (regPassword.length < 6) {
      setRegError("Password must be at least 6 characters.");
      return;
    }

    try {
      const response = await fetch('http://localhost:3001/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: `user-${Date.now()}`,
          name: regName,
          email: regEmail,
          password: regPassword,
          role: 'student'
        })
      });

      const data = await response.json();
      if (!response.ok) {
        setRegError(data.error || 'Registration failed');
        return;
      }

      onRegister({
        id: data.user.id,
        name: data.user.name,
        email: data.user.email,
        password: regPassword,
        role: data.user.role as UserProfile['role']
      });
      setRegSuccess('✓ Account created successfully! You can now login.');
      setTimeout(() => {
        setShowRegister(false);
        setRegName("");
        setRegEmail("");
        setRegPassword("");
      }, 2000);
    } catch (err) {
      setRegError('Failed to register. Make sure the server is running on port 3001.');
    }
  };

  return (
    <div className="login-shell">
      <section className="login-card">
        <div className="login-hero">
          <h1>St. Margaret Competition Portal</h1>
          <p>
            Inter-school competitions, talent tracking, approvals, and results in one beautiful dashboard.
          </p>
        </div>

        {!showRegister ? (
          <>
            <form onSubmit={handleSubmit} className="login-form">
              <div className="input-group">
                <label>Email</label>
                <input
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@stmargaretsrsecschool.com"
                />
              </div>
              <div className="input-group">
                <label>Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                />
              </div>
              <button className="primary-button full-width" type="submit">
                Sign in
              </button>
              {error && <p className="feedback error">{error}</p>}
              <div className="hint-box">
                <strong>Demo account</strong>
                <small>aisha@stmargaret.edu / Coordinator@2025</small>
              </div>
            </form>
            <div style={{ textAlign: 'center', marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid #e0e0e0' }}>
              <p style={{ margin: '0.5rem 0', fontSize: '0.9rem' }}>Don't have an account?</p>
              <button
                onClick={() => setShowRegister(true)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#2563eb',
                  cursor: 'pointer',
                  textDecoration: 'underline',
                  fontSize: '0.95rem',
                  fontWeight: '500'
                }}
              >
                📝 Register here
              </button>
            </div>
          </>
        ) : (
          <>
            <form onSubmit={handleRegister} className="login-form">
              <h3 style={{ marginBottom: '1rem' }}>Create Account</h3>
              <div className="input-group">
                <label>Full Name</label>
                <input
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="Your name"
                />
              </div>
              <div className="input-group">
                <label>Email</label>
                <input
                  type="email"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="your@school.edu"
                />
              </div>
              <div className="input-group">
                <label>Password</label>
                <input
                  type="password"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                />
              </div>
              <div className="input-group">
                <label>Account type</label>
                <input value="Student" disabled />
              </div>
              <button className="primary-button full-width" type="submit">
                Create Account
              </button>
              {regError && <p className="feedback error">{regError}</p>}
              {regSuccess && <p className="feedback success">{regSuccess}</p>}
            </form>
            <div style={{ textAlign: 'center', marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid #e0e0e0' }}>
              <button
                onClick={() => {
                  setShowRegister(false);
                  setRegError("");
                  setRegSuccess("");
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#2563eb',
                  cursor: 'pointer',
                  textDecoration: 'underline',
                  fontSize: '0.95rem',
                  fontWeight: '500'
                }}
              >
                ← Back to Login
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function CoordinatorDashboard({
  competitions,
  users,
  onExport,
  updateCompetition,
}: {
  competitions: Competition[];
  users: UserProfile[];
  onExport: (competition: Competition) => void;
  updateCompetition: (competition: Competition) => void;
}) {
  const pending = competitions.reduce(
    (count, competition) =>
      count +
      competition.events.filter((event) => event.status === "pending").length,
    0
  );
  const submitted = competitions.reduce(
    (count, competition) =>
      count +
      competition.events.filter((event) => event.status === "submitted").length,
    0
  );

  return (
    <div className="dashboard-shell">
      <div className="panel hero-card">
        <div>
          <p className="eyebrow">Coordinator Control</p>
          <h1>Manage all competitions</h1>
          <p>
            Create events, assign teachers, review submissions, and export
            finalized rosters.
          </p>
        </div>
        <div className="hero-actions">
          <Link to="/dashboard/create" className="primary-button">
            Create competition
          </Link>
        </div>
      </div>

      <div className="grid-3">
        <div className="stat-card">
          <span>Active Competitions</span>
          <strong>{competitions.length}</strong>
        </div>
        <div className="stat-card">
          <span>Pending Events</span>
          <strong>{pending}</strong>
        </div>
        <div className="stat-card">
          <span>Submitted Teams</span>
          <strong>{submitted}</strong>
        </div>
      </div>

      <div className="panel list-card">
        <div className="card-title">
          <h2>All Competitions</h2>
        </div>
        <div className="competition-list">
          {competitions.map((competition) => (
            <div key={competition.id} className="competition-item">
              <div>
                <h3>{competition.name}</h3>
                <p>
                  {competition.hostSchool} · {competition.venue}
                </p>
                <small>{competition.events.length} events</small>
              </div>
              <button
                className="secondary-button"
                onClick={() => onExport(competition)}
              >
                Export roster
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="panel list-card">
        <div className="card-title">
          <h2>Event Status</h2>
        </div>
        <div className="event-list">
          {competitions.flatMap((competition) =>
            competition.events.map((event) => (
              <div key={event.id} className="event-item">
                <div>
                  <strong>{event.name}</strong>
                  <span className="status-badge">{event.status}</span>
                </div>
                <select
                  value={event.assignedTeacher ?? ""}
                  onChange={(e) => {
                    const updatedCompetition = {
                      ...competition,
                      events: competition.events.map((x) =>
                        x.id === event.id
                          ? { ...x, assignedTeacher: e.target.value }
                          : x
                      ),
                    };
                    updateCompetition(updatedCompetition);
                  }}
                >
                  <option value="">Assign teacher</option>
                  {users
                    .filter((item) => item.role === "teacher")
                    .map((teacher) => (
                      <option key={teacher.id} value={teacher.id}>
                        {teacher.name}
                      </option>
                    ))}
                </select>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function CompetitionBuilder({
  competitions,
  users,
  createCompetition,
  updateCompetition,
  parsedCompetitions,
  setParsedCompetitions,
  updateParsedCompetition,
  publishParsedCompetition,
}: {
  competitions: Competition[];
  users: UserProfile[];
  createCompetition: (competition: Competition) => void;
  updateCompetition: (competition: Competition) => void;
  parsedCompetitions: Competition[];
  setParsedCompetitions: Dispatch<SetStateAction<Competition[]>>;
  updateParsedCompetition: (competition: Competition) => void;
  publishParsedCompetition: (competitionId: string) => void;
}) {
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [isParsingPdf, setIsParsingPdf] = useState(false);
  const [feedback, setFeedback] = useState("");

  const draftCompetitions = parsedCompetitions.filter((competition) => competition.status === 'draft');
  const publishedCompetitions = parsedCompetitions.filter((competition) => competition.status === 'published');

  const handlePdfFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setPdfFile(file);
    setIsParsingPdf(true);
    setFeedback('Uploading PDF and extracting competitions...');

    try {
      const formData = new FormData();
      formData.append('file', file);
      const response = await fetch('http://localhost:3001/api/competitions/parse-pdf', {
        method: 'POST',
        body: formData,
      });
      if (!response.ok) {
        throw new Error('Parsing failed');
      }
      const data = await response.json();
      if (Array.isArray(data.competitions)) {
        setParsedCompetitions(data.competitions);
        setFeedback(`Extracted ${data.competitions.length} competitions. Review, edit, and publish.`);
      } else {
        setFeedback('No competitions were extracted from the PDF.');
      }
    } catch (error) {
      console.error(error);
      setFeedback('Failed to parse PDF. Please try another brochure.');
    } finally {
      setIsParsingPdf(false);
    }
  };

  const handleFieldChange = (
    competitionId: string,
    field: keyof Competition,
    value: string
  ) => {
    const updated = parsedCompetitions.map((competition) =>
      competition.id === competitionId ? { ...competition, [field]: value } : competition
    );
    setParsedCompetitions(updated);
  };

  const handleListFieldChange = (
    competitionId: string,
    field: 'eligibleClasses' | 'rules' | 'judgementCriteria',
    value: string
  ) => {
    const updated = parsedCompetitions.map((competition) => {
      if (competition.id !== competitionId) return competition;
      const nextValue = value
        .split(/[,;\n]+/)
        .map((item) => item.trim())
        .filter(Boolean);
      return { ...competition, [field]: nextValue };
    });
    setParsedCompetitions(updated);
  };

  return (
    <div className="dashboard-shell">
      <div className="panel hero-card">
        <div>
          <p className="eyebrow">Admin PDF Parser</p>
          <h1>Upload brochure and extract events</h1>
          <p>
            Upload a school fest brochure PDF. The backend will extract each event,
            create a draft record, and let you publish competitions for teachers.
          </p>
        </div>
      </div>

      <div className="panel form-card">
        <div className="card-title">
          <h2>Upload PDF Brochure</h2>
        </div>
        <div className="input-group">
          <label>Choose PDF file</label>
          <input type="file" accept=".pdf" onChange={handlePdfFileChange} />
        </div>
        <p className="feedback">
          {isParsingPdf
            ? 'Parsing brochure...'
            : draftCompetitions.length > 0
            ? `Loaded ${draftCompetitions.length} drafts and ${publishedCompetitions.length} published.`
            : 'Upload a PDF to extract competitions into draft mode.'}
        </p>
      </div>

      <div className="panel list-card">
        <div className="card-title">
          <h2>Draft competitions</h2>
        </div>
        {draftCompetitions.length === 0 ? (
          <p className="empty-state">No draft competitions yet. Upload a brochure first.</p>
        ) : (
          draftCompetitions.map((competition) => (
            <div key={competition.id} className="competition-item competition-card">
              <div>
                <div className="input-group">
                  <label>Event Name</label>
                  <input
                    value={competition.name}
                    onChange={(e) => handleFieldChange(competition.id, 'name', e.target.value)}
                  />
                </div>
                <div className="input-group">
                  <label>Concept</label>
                  <input
                    value={competition.concept ?? ''}
                    onChange={(e) => handleFieldChange(competition.id, 'concept', e.target.value)}
                  />
                </div>
                <div className="grid-3">
                  <div className="input-group">
                    <label>Eligible classes</label>
                    <input
                      value={(competition.eligibleClasses ?? []).join(', ')}
                      onChange={(e) => handleListFieldChange(competition.id, 'eligibleClasses', e.target.value)}
                      placeholder="IX, X, VI-VIII"
                    />
                  </div>
                  <div className="input-group">
                    <label>Participants</label>
                    <input
                      value={competition.participantCount ?? ''}
                      onChange={(e) => handleFieldChange(competition.id, 'participantCount', e.target.value)}
                      placeholder="e.g. 5+2"
                    />
                  </div>
                  <div className="input-group">
                    <label>Duration</label>
                    <input
                      value={competition.duration ?? ''}
                      onChange={(e) => handleFieldChange(competition.id, 'duration', e.target.value)}
                      placeholder="e.g. 1 hour"
                    />
                  </div>
                </div>
                <div className="grid-3">
                  <div className="input-group">
                    <label>Mode</label>
                    <input
                      value={competition.mode ?? ''}
                      onChange={(e) => handleFieldChange(competition.id, 'mode', e.target.value)}
                      placeholder="Online / Offline"
                    />
                  </div>
                  <div className="input-group">
                    <label>Language</label>
                    <input
                      value={competition.language ?? ''}
                      onChange={(e) => handleFieldChange(competition.id, 'language', e.target.value)}
                    />
                  </div>
                  <div className="input-group">
                    <label>Venue</label>
                    <input
                      value={competition.venue ?? ''}
                      onChange={(e) => handleFieldChange(competition.id, 'venue', e.target.value)}
                    />
                  </div>
                </div>
                <div className="input-group">
                  <label>Contact name</label>
                  <input
                    value={competition.contactName ?? ''}
                    onChange={(e) => handleFieldChange(competition.id, 'contactName', e.target.value)}
                  />
                </div>
                <div className="input-group">
                  <label>Contact phone</label>
                  <input
                    value={competition.contactPhone ?? ''}
                    onChange={(e) => handleFieldChange(competition.id, 'contactPhone', e.target.value)}
                  />
                </div>
                <div className="input-group">
                  <label>Rules</label>
                  <textarea
                    rows={3}
                    value={(competition.rules ?? []).join('\n')}
                    onChange={(e) => handleListFieldChange(competition.id, 'rules', e.target.value)}
                  />
                </div>
                <div className="input-group">
                  <label>Judgement criteria</label>
                  <textarea
                    rows={3}
                    value={(competition.judgementCriteria ?? []).join('\n')}
                    onChange={(e) => handleListFieldChange(competition.id, 'judgementCriteria', e.target.value)}
                  />
                </div>
              </div>
              <div className="competition-actions">
                <button
                  className="primary-button"
                  onClick={() => updateParsedCompetition(competition)}
                >
                  Save Draft
                </button>
                <button
                  className="secondary-button"
                  onClick={() => publishParsedCompetition(competition.id)}
                >
                  Publish
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="panel list-card">
        <div className="card-title">
          <h2>Published competitions</h2>
        </div>
        {publishedCompetitions.length === 0 ? (
          <p className="empty-state">
            Published competitions appear here after you publish a draft.
          </p>
        ) : (
          publishedCompetitions.map((competition) => (
            <div key={competition.id} className="competition-item">
              <div>
                <h3>{competition.name}</h3>
                <p>{competition.eligibleClasses?.join(', ') || 'All classes'}</p>
              </div>
              <button
                className="secondary-button"
                onClick={() => publishParsedCompetition(competition.id)}
              >
                Published
              </button>
            </div>
          ))
        )}
      </div>

      {feedback && <p className="feedback">{feedback}</p>}
    </div>
  );
}


function TeacherDashboard({
  competitions,
  parsedCompetitions,
  assignments,
  students,
  user,
  updateCompetition,
  createAssignments,
  messageThreads,
}: {
  competitions: Competition[];
  parsedCompetitions: Competition[];
  assignments: Assignment[];
  students: StudentRecord[];
  user: UserProfile;
  updateCompetition: (competition: Competition) => void;
  createAssignments: (
    competitionId: string,
    teacherId: string,
    studentIds: string[]
  ) => Promise<void>;
  messageThreads: MessageThread[];
}) {
  const assignedEvents = competitions.flatMap((competition) =>
    competition.events.filter((event) => event.assignedTeacher === user.id)
  );
  const [selectedEventId, setSelectedEventId] = useState(
    assignedEvents[0]?.id ?? ""
  );
  const [studentSearch, setStudentSearch] = useState("");
  const [selectedStudents, setSelectedStudents] = useState<
    { id: string; name: string; email: string; cls: string; section: string }[]
  >([]);
  const [assignFeedback, setAssignFeedback] = useState("");
  const [filterClass, setFilterClass] = useState("");
  const [filterMode, setFilterMode] = useState("");
  const [filterSubject, setFilterSubject] = useState("");
  const [filterDate, setFilterDate] = useState("");
  const [selectedCompetitionId, setSelectedCompetitionId] = useState("");

  const publishedCompetitions = parsedCompetitions.filter(
    (competition) => competition.status === 'published'
  );

  const selectedCompetition = publishedCompetitions.find(
    (competition) => competition.id === selectedCompetitionId
  );

  const competitionFilters = publishedCompetitions.filter((competition) => {
    if (filterClass && !competition.eligibleClasses?.some((cls) =>
      cls.toLowerCase().includes(filterClass.toLowerCase())
    )) {
      return false;
    }
    if (filterMode && !competition.mode?.toLowerCase().includes(filterMode.toLowerCase())) {
      return false;
    }
    if (filterSubject && !competition.name.toLowerCase().includes(filterSubject.toLowerCase()) && !competition.concept?.toLowerCase().includes(filterSubject.toLowerCase())) {
      return false;
    }
    if (filterDate && competition.createdAt && !competition.createdAt.startsWith(filterDate)) {
      return false;
    }
    return true;
  });

  const currentStudentList = selectedCompetition
    ? students.filter((student) => {
        if (!selectedCompetition.eligibleClasses || selectedCompetition.eligibleClasses.length === 0) {
          return true;
        }
        return selectedCompetition.eligibleClasses.some((eligible) => {
          const normalizedStudent = student.cls.toLowerCase();
          const normalizedEligible = eligible.toLowerCase();
          return (
            normalizedStudent === normalizedEligible ||
            normalizedEligible.includes(normalizedStudent) ||
            normalizedStudent.includes(normalizedEligible)
          );
        });
      })
    : [];

  const filteredStudents = currentStudentList
    .filter((student) =>
      student.id.toLowerCase().includes(studentSearch.toLowerCase()) ||
      student.name.toLowerCase().includes(studentSearch.toLowerCase())
    )
    .filter((student) => !selectedStudents.some((s) => s.id === student.id));

  const selectedCompetitionMax = selectedCompetition?.participantCountMax ||
    Number(selectedCompetition?.participantCount?.match(/(\d+)/)?.[1]) ||
    0;

  const currentAssignments = selectedCompetitionId
    ? assignments.filter((assignment) => assignment.competitionId === selectedCompetitionId)
    : [];

  const handleAssignStudents = async () => {
    if (!selectedCompetition) {
      setAssignFeedback('Select a published competition first.');
      return;
    }

    if (selectedStudents.length === 0) {
      setAssignFeedback('Select at least one student.');
      return;
    }

    if (selectedCompetitionMax > 0 && selectedStudents.length + currentAssignments.length > selectedCompetitionMax) {
      setAssignFeedback(`You can only assign up to ${selectedCompetitionMax} students for this competition.`);
      return;
    }

    await createAssignments(
      selectedCompetition.id,
      user.id,
      selectedStudents.map((student) => student.id)
    );

    setAssignFeedback('✓ Students assigned successfully. They will see this on their dashboard.');
    setSelectedStudents([]);
  };

  const threads = messageThreads.filter((t) => t.teacherId === user.id);

  return (
    <div className="dashboard-shell">
      <div className="panel hero-card">
        <div>
          <p className="eyebrow">Teacher Dashboard</p>
          <h1>Browse published competitions</h1>
          <p>
            Filter by class, mode, subject area, or date, then assign students to
            competitions you manage.
          </p>
        </div>
      </div>

      <div className="grid-3">
        <div className="stat-card">
          <span>Published competitions</span>
          <strong>{publishedCompetitions.length}</strong>
        </div>
        <div className="stat-card">
          <span>Assigned students</span>
          <strong>{assignments.filter((assignment) => assignment.teacherId === user.id).length}</strong>
        </div>
        <div className="stat-card">
          <span>Available drafts</span>
          <strong>{parsedCompetitions.filter((competition) => competition.status === 'draft').length}</strong>
        </div>
      </div>

      <div className="panel form-card">
        <div className="card-title">
          <h2>Competition filters</h2>
        </div>
        <div className="grid-4">
          <div className="input-group">
            <label>Class</label>
            <input value={filterClass} onChange={(e) => setFilterClass(e.target.value)} placeholder="IX, X, OPEN" />
          </div>
          <div className="input-group">
            <label>Mode</label>
            <input value={filterMode} onChange={(e) => setFilterMode(e.target.value)} placeholder="Online / Offline" />
          </div>
          <div className="input-group">
            <label>Subject</label>
            <input value={filterSubject} onChange={(e) => setFilterSubject(e.target.value)} placeholder="Science / English" />
          </div>
          <div className="input-group">
            <label>Date</label>
            <input type="date" value={filterDate} onChange={(e) => setFilterDate(e.target.value)} />
          </div>
        </div>
      </div>

      <div className="panel list-card">
        <div className="card-title">
          <h2>Available competitions</h2>
        </div>
        {competitionFilters.length === 0 ? (
          <p className="empty-state">No published competitions match your filters.</p>
        ) : (
          competitionFilters.map((competition) => (
            <div key={competition.id} className="competition-item">
              <div>
                <h3>{competition.name}</h3>
                <p>{competition.eligibleClasses?.join(', ') || 'All classes'}</p>
                <small>{competition.mode || 'Mode not specified'} · {competition.participantCount || 'Participants TBD'}</small>
              </div>
              <button
                className="secondary-button"
                onClick={() => {
                  setSelectedCompetitionId(competition.id);
                  setAssignFeedback('');
                }}
              >
                Assign Students
              </button>
            </div>
          ))
        )}
      </div>

      <div className="grid-2">
        <div className="panel form-card">
          <div className="card-title">
            <h2>Competition details</h2>
          </div>
          {selectedCompetition ? (
            <>
              <p><strong>{selectedCompetition.name}</strong></p>
              <p>{selectedCompetition.concept}</p>
              <div className="input-group">
                <label>Eligible classes</label>
                <input readOnly value={selectedCompetition.eligibleClasses?.join(', ') || 'All classes'} />
              </div>
              <div className="grid-3">
                <div className="input-group">
                  <label>Participants</label>
                  <input readOnly value={selectedCompetition.participantCount || 'TBD'} />
                </div>
                <div className="input-group">
                  <label>Mode</label>
                  <input readOnly value={selectedCompetition.mode || 'TBD'} />
                </div>
                <div className="input-group">
                  <label>Language</label>
                  <input readOnly value={selectedCompetition.language || 'Any'} />
                </div>
              </div>
              <div className="input-group">
                <label>Rules</label>
                <textarea readOnly rows={3} value={(selectedCompetition.rules ?? []).join('\n')} />
              </div>
              <div className="input-group">
                <label>Judgement criteria</label>
                <textarea readOnly rows={3} value={(selectedCompetition.judgementCriteria ?? []).join('\n')} />
              </div>
              <div className="grid-2">
                <div className="input-group">
                  <label>Contact person</label>
                  <input readOnly value={selectedCompetition.contactName || 'TBD'} />
                </div>
                <div className="input-group">
                  <label>Phone</label>
                  <input readOnly value={selectedCompetition.contactPhone || 'TBD'} />
                </div>
              </div>
            </>
          ) : (
            <p className="empty-state">Select a competition to see full details and assign students.</p>
          )}
        </div>

        <div className="panel form-card">
          <div className="card-title">
            <h2>Assign students</h2>
          </div>
          {selectedCompetition ? (
            <>
              <div className="input-group">
                <label>Search students</label>
                <input
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Name or ID"
                />
              </div>
              <div className="search-results">
                {filteredStudents.slice(0, 5).map((student) => (
                  <button
                    key={student.id}
                    className="result-item"
                    onClick={() => {
                      if (!selectedStudents.find((s) => s.id === student.id)) {
                        setSelectedStudents([
                          ...selectedStudents,
                          {
                            id: student.id,
                            name: student.name,
                            email: student.email || "",
                            cls: student.cls,
                            section: student.section,
                          },
                        ]);
                      }
                    }}
                  >
                    {student.name} ({student.cls})
                  </button>
                ))}
              </div>
              <div className="card-title">
                <h2>Selected students ({selectedStudents.length})</h2>
              </div>
              <div className="selected-list">
                {selectedStudents.map((student) => (
                  <div key={student.id} className="selected-item">
                    <div>
                      <strong>{student.name}</strong>
                      <small>{student.cls} · {student.section}</small>
                    </div>
                    <button
                      className="remove-btn"
                      onClick={() => setSelectedStudents(selectedStudents.filter((s) => s.id !== student.id))}
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
              <button className="primary-button full-width" onClick={handleAssignStudents}>
                Assign Selected Students
              </button>
              {assignFeedback && <p className="feedback">{assignFeedback}</p>}
            </>
          ) : (
            <p className="empty-state">Pick a competition before assigning students.</p>
          )}
        </div>
      </div>
    </div>
  );
}

function StudentProfile({
  user,
  students,
  messageThreads,
  competitions,
  parsedCompetitions,
  assignments,
}: {
  user: UserProfile;
  students: StudentRecord[];
  messageThreads: MessageThread[];
  competitions: Competition[];
  parsedCompetitions: Competition[];
  assignments: Assignment[];
}) {
  const studentRecord = students.find((item) => item.email === user.email);
  if (!studentRecord) return <div>Student record not found.</div>;

  const relatedEvents = competitions.flatMap((competition) =>
    competition.events.filter((event) =>
      event.studentIds?.includes(studentRecord.id) ??
      event.studentNames.split(',').map((name) => name.trim()).includes(studentRecord.name)
    )
  );
  
  // Get threads for this student - these contain teacher information
  const threads = messageThreads.filter(
    (t) => t.studentId === studentRecord.id
  );

  return (
    <div className="dashboard-shell">
      <div className="panel hero-card">
        <div>
          <p className="eyebrow">Student Profile</p>
          <h1>{studentRecord.name}</h1>
          <p>
            {studentRecord.cls} · Section {studentRecord.section} · {studentRecord.house}
          </p>
        </div>
      </div>

      <div className="grid-2">
        <div className="panel list-card">
          <div className="card-title">
            <h2>Your Competitions</h2>
          </div>
          {relatedEvents.length > 0 ? (
            relatedEvents.map((event) => (
              <div key={event.id} className="event-item">
                <strong>{event.name}</strong>
                <span className={`status-${event.status}`}>
                  {event.status}
                </span>
              </div>
            ))
          ) : (
            <p className="empty-state">
              No competitions assigned yet.
            </p>
          )}
        </div>

        <div className="panel list-card">
          <div className="card-title">
            <h2>Teachers & Messages</h2>
          </div>
          {threads.length > 0 ? (
            threads.map((thread) => (
              <div key={thread.id} className="teacher-card">
                <strong>{thread.teacherName || 'Teacher (No name)'}</strong>
                <small style={{ display: 'block', marginTop: '0.25rem' }}>
                  {thread.messages.length} messages
                </small>
              </div>
            ))
          ) : (
            <p className="empty-state">
              No teachers assigned yet. Teachers will appear here when they message you.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function MessagingHub({
  user,
  students,
  messageThreads,
}: {
  user: UserProfile | null;
  students: StudentRecord[];
  messageThreads: MessageThread[];
}) {
  const [selectedThreadId, setSelectedThreadId] = useState("");
  const [reply, setReply] = useState("");

  if (!user) return null;

  const threads =
    user.role === "teacher"
      ? messageThreads.filter((t) => t.teacherId === user.id)
      : messageThreads.filter((t) => t.studentId === user.id);

  const selectedThread = threads.find((t) => t.id === selectedThreadId) ?? threads[0];

  const handleSend = () => {
    if (!reply.trim() || !selectedThread) return;
    messageService.addMessage(
      selectedThread.id,
      user.role === "teacher" ? "teacher" : "student",
      reply.trim(),
      user.id,
      user.role === "teacher" ? selectedThread.studentId : selectedThread.teacherId
    );
    setReply("");
  };

  return (
    <div className="messaging-hub">
      <div className="threads-panel">
        <div className="panel">
          <div className="card-title">
            <h2>Messages</h2>
          </div>
          <div className="threads-list">
            {threads.length > 0 ? (
              threads.map((thread) => {
                const threadTitle =
                  user.role === 'student'
                    ? thread.teacherName || 'Teacher'
                    : thread.studentName;

                return (
                  <button
                    key={thread.id}
                    className={`thread-row ${
                      thread.id === selectedThreadId ? "active" : ""
                    }`}
                    onClick={() => setSelectedThreadId(thread.id)}
                  >
                    <div>
                      <strong>{threadTitle}</strong>
                      <small>
                        {thread.messages[thread.messages.length - 1]?.text.slice(
                          0,
                          40
                        )}...
                      </small>
                    </div>
                  </button>
                );
              })
            ) : (
              <p className="empty-state">No conversations yet.</p>
            )}
          </div>
        </div>
      </div>

      <div className="chat-panel">
        {selectedThread ? (
          <div className="panel">
            <div className="chat-header">
              <h2>
                {user.role === 'student'
                  ? selectedThread.teacherName || 'Teacher'
                  : selectedThread.studentName}
              </h2>
              {user.role === 'teacher' && (
                <small>{selectedThread.studentEmail}</small>
              )}
            </div>
            <div className="messages-list">
              {selectedThread.messages.map((message, idx) => (
                <div
                  key={idx}
                  className={`message ${
                    message.from === "system"
                      ? "system"
                      : message.from === "teacher"
                      ? "teacher"
                      : "student"
                  }`}
                >
                  <div className="message-content">
                    <p>{message.text}</p>
                    <small>{message.timestamp}</small>
                  </div>
                </div>
              ))}
            </div>
            <div className="chat-input">
              <input
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder="Type your message..."
                onKeyPress={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
              />
              <button className="primary-button" onClick={handleSend}>
                Send
              </button>
            </div>
          </div>
        ) : (
          <div className="panel">
            <p className="empty-state">Select a conversation to start messaging</p>
          </div>
        )}
      </div>
    </div>
  );
}

function ManagementOverview({
  competitions,
}: {
  competitions: Competition[];
}) {
  return (
    <div className="dashboard-shell">
      <div className="panel hero-card">
        <div>
          <p className="eyebrow">Management Dashboard</p>
          <h1>Competition Overview</h1>
          <p>Track participation, performance metrics, and awards.</p>
        </div>
      </div>

      <div className="grid-3">
        <div className="stat-card">
          <span>Total Competitions</span>
          <strong>{competitions.length}</strong>
        </div>
        <div className="stat-card">
          <span>Total Events</span>
          <strong>{competitions.reduce((sum, c) => sum + c.events.length, 0)}</strong>
        </div>
        <div className="stat-card">
          <span>Students Participating</span>
          <strong>42</strong>
        </div>
      </div>

      <div className="panel list-card">
        <div className="card-title">
          <h2>Performance Highlights</h2>
        </div>
        <div className="highlight-item">
          <span>Best Department</span>
          <strong>English</strong>
        </div>
        <div className="highlight-item">
          <span>Top Performer</span>
          <strong>Riya Sharma</strong>
        </div>
      </div>
    </div>
  );
}

export default App;
