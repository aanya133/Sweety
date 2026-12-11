import { useCallback, useEffect, useState } from "react";
import "./App.css";

const API_URL = "http://localhost:5000/api";

const SLOTS = [
  "Morning fasting",
  "After breakfast",
  "After lunch",
  "After dinner",
];

function getLocalDate() {
  const today = new Date();

  return [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");
}

function formatDate(date) {
  if (!date) return "—";

  const [year, month, day] = date.split("-");

  return new Date(year, month - 1, day).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}


  function SweetyLogo({ href }) {
  return (
    <a href={href} className="ledger-logo">
      <span className="logo-word">
        sweety<span className="logo-dot">.</span>
      </span>

    <svg
  className="logo-stethoscope"
  viewBox="0 0 100 65"
  fill="none"
  xmlns="http://www.w3.org/2000/svg"
>
  {/* Earplugs */}
  <rect x="12" y="5" width="5" height="10" rx="2.5" fill="#55514D" />
  <rect x="29" y="5" width="5" height="10" rx="2.5" fill="#55514D" />

  {/* Silver tubes */}
  <path
    d="M14.5 14 C5 27 17 39 32 42"
    stroke="#77716A"
    strokeWidth="1.8"
    strokeLinecap="round"
  />

  <path
    d="M31.5 14 C42 27 36 36 32 42"
    stroke="#77716A"
    strokeWidth="1.8"
    strokeLinecap="round"
  />

  {/* Red U-shaped tube */}
  <path
    d="M32 42 C39 57 58 57 65 40"
    stroke="#A85E4C"
    strokeWidth="3"
    strokeLinecap="round"
  />

  {/* Tube extending towards y */}
  <path
    d="M65 40 C72 32 76 24 77 17"
    stroke="#A85E4C"
    strokeWidth="3"
    strokeLinecap="round"
  />

  {/* Chestpiece */}
  <circle cx="78" cy="12" r="6" stroke="#77716A" strokeWidth="1.8" />
  <circle cx="78" cy="12" r="3.5" stroke="#A85E4C" strokeWidth="1" />
  <circle cx="78" cy="12" r="1.3" fill="#77716A" />
</svg>
    </a>
  );
}
function App() {
  const [isLogin, setIsLogin] = useState(true);

  const [formData, setFormData] = useState({
    full_name: "",
    email: "",
    password: "",
  });

  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const [user, setUser] = useState(() => {
    const savedUser = localStorage.getItem("user");
    const savedToken = localStorage.getItem("token");

    return savedUser && savedToken ? JSON.parse(savedUser) : null;
  });

  const [readings, setReadings] = useState([]);

  const [reports, setReports] = useState({
    daily: null,
    month: null,
    previousMonth: null,
  });

  const [selectedDate, setSelectedDate] = useState(getLocalDate());

  const [readingForm, setReadingForm] = useState({
    reading_date: getLocalDate(),
    slot: "",
    glucose_level: "",
  });

  const [editingId, setEditingId] = useState(null);
  const [readingMessage, setReadingMessage] = useState("");
  const [dashboardLoading, setDashboardLoading] = useState(false);

  const token = localStorage.getItem("token");

  // Common authenticated API request
const apiRequest = useCallback(async (endpoint, options = {}) => {
    const response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...options.headers,
      },
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Something went wrong.");
    }

    return data;
    }, [token]);

  // Fetch readings and reports
  const fetchDashboardData = useCallback(async () => {
    setDashboardLoading(true);
    setReadingMessage("");

    try {
      const results = await Promise.allSettled([
        apiRequest("/readings"),
        apiRequest(`/readings/reports/daily?date=${selectedDate}`),
        apiRequest(`/readings/reports/month-to-date?date=${selectedDate}`),
        apiRequest("/readings/reports/previous-month"),
      ]);

      if (results[0].status === "fulfilled") {
        setReadings(results[0].value.readings || []);
      } else {
        console.error("Readings error:", results[0].reason);
        setReadingMessage(results[0].reason.message);
      }

      if (
        results[1].status === "fulfilled" &&
        results[2].status === "fulfilled" &&
        results[3].status === "fulfilled"
      ) {
        setReports({
          daily: results[1].value.report,
          month: results[2].value.report,
          previousMonth: results[3].value.report,
        });
      } else {
        results.forEach((result, index) => {
          if (result.status === "rejected") {
            console.error(
              `Report request ${index} failed:`,
              result.reason
            );
          }
        });

        setReadingMessage(
          "Some reports could not be loaded. Please refresh."
        );
      }
    } finally {
      setDashboardLoading(false);
    }
  }, [apiRequest, selectedDate]);

  // Load dashboard data after login and whenever selected date changes
 useEffect(() => {
  if (!user || !token) return;

  const timeoutId = window.setTimeout(() => {
    fetchDashboardData();
  }, 0);

  return () => window.clearTimeout(timeoutId);
}, [user, token, fetchDashboardData]);
  

  // Authentication input
  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  // Signup and login
  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage("");
    setLoading(true);

    const endpoint = isLogin ? "login" : "register";

    try {
      const response = await fetch(`${API_URL}/auth/${endpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Something went wrong.");
      }

      if (isLogin) {
  localStorage.setItem("token", data.token);
  localStorage.setItem("user", JSON.stringify(data.user));

  setSelectedDate(getLocalDate());

  setReadingForm({
    reading_date: getLocalDate(),
    slot: "",
    glucose_level: "",
  });

  setEditingId(null);
  setReadingMessage("");

  setUser(data.user);
  setMessage("");
} else {
        setMessage("Account created successfully! Please log in.");
        setIsLogin(true);

        setFormData({
          full_name: "",
          email: formData.email,
          password: "",
        });
      }
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  };

  // Logout
  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    setUser(null);
    setReadings([]);

    setSelectedDate(getLocalDate());

setReadingForm({
  reading_date: getLocalDate(),
  slot: "",
  glucose_level: "",
});

setEditingId(null);

    setReports({
      daily: null,
      month: null,
      previousMonth: null,
    });

    setReadingMessage("");
    setMessage("");
  };

  // Reading input
  const handleReadingChange = (e) => {
    setReadingForm({
      ...readingForm,
      [e.target.name]: e.target.value,
    });
  };

  // Add or update a reading
  const handleReadingSubmit = async (e) => {
    e.preventDefault();
    setReadingMessage("");

    // Validate empty glucose value
    if (readingForm.glucose_level === "") {
      setReadingMessage("Please enter a glucose value.");
      return;
    }

    if (!readingForm.reading_date || !readingForm.slot) {
      setReadingMessage("Please fill in all the fields.");
      return;
    }

    const glucoseLevel = Number(readingForm.glucose_level);

    if (
      !Number.isInteger(glucoseLevel) ||
      glucoseLevel < 40 ||
      glucoseLevel > 600
    ) {
      setReadingMessage(
        "Value must be between 40 and 600 mg/dl."
      );
      return;
    }

    if (readingForm.reading_date > getLocalDate()) {
      setReadingMessage("Date cannot be in the future.");
      return;
    }

    setLoading(true);

    try {
      const endpoint = editingId
        ? `/readings/${editingId}`
        : "/readings";

      const method = editingId ? "PUT" : "POST";

      await apiRequest(endpoint, {
        method,
        body: JSON.stringify({
          reading_date: readingForm.reading_date,
          slot: readingForm.slot,
          glucose_level: glucoseLevel,
        }),
      });

      setReadingMessage(
        editingId
          ? "Reading updated successfully!"
          : "Reading added successfully!"
      );

      setReadingForm({
        reading_date: getLocalDate(),
        slot: "",
        glucose_level: "",
      });

      setEditingId(null);

      await fetchDashboardData();
    } catch (error) {
      setReadingMessage(error.message);
    } finally {
      setLoading(false);
    }
  };

  // Edit reading
  const handleEdit = (reading) => {
    setEditingId(reading.id);

    setReadingForm({
      reading_date: reading.reading_date.slice(0, 10),
      slot: reading.slot,
      glucose_level: reading.glucose_level,
    });

    setReadingMessage("");

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Cancel editing
  const handleCancelEdit = () => {
    setEditingId(null);

    setReadingForm({
      reading_date: getLocalDate(),
      slot: "",
      glucose_level: "",
    });

    setReadingMessage("");
  };

  // Delete reading
  const handleDelete = async (id) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this reading?"
    );

    if (!confirmed) return;

    setReadingMessage("");

    try {
      await apiRequest(`/readings/${id}`, {
        method: "DELETE",
      });

      setReadingMessage("Reading deleted successfully!");

      await fetchDashboardData();
    } catch (error) {
      setReadingMessage(error.message);
    }
  };

  // Selected date readings
  const selectedDayReadings = readings
    .filter(
      (reading) =>
        reading.reading_date.slice(0, 10) === selectedDate
    )
    .sort((a, b) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot));

  // Report summary
  const dailyReport = reports.daily || {};
  const monthReport = reports.month || {};
  const previousReport = reports.previousMonth || {};

  // Authentication page
  if (!user) {
    return (
      <div className="ledger-auth">
        <div className="ledger-auth-brand">
         <SweetyLogo href="#home" />

          <div className="auth-editorial">
            <p className="ledger-label">A PERSONAL HEALTH RECORD</p>

            <h1>
              Every reading
              <br />
              has a place.
            </h1>

            <p>
              Keep your daily glucose records organised,
              one entry at a time.
            </p>
          </div>

          <p className="auth-bottom-note">
            A little more care, every day.
          </p>
        </div>

        <div className="ledger-auth-content">
          <div className="auth-form-wrap">
            <p className="ledger-label">
              {isLogin ? "MEMBER ACCESS" : "NEW JOURNAL"}
            </p>

            <h2>
              {isLogin ? "Welcome back." : "Create your account."}
            </h2>

            <p className="auth-subtitle">
              {isLogin
                ? "Sign in to access your personal records."
                : "Set up your personal glucose journal."}
            </p>

            <form onSubmit={handleSubmit}>
              {!isLogin && (
                <div className="ledger-field">
                  <label>Full name</label>
                  <input
                    type="text"
                    name="full_name"
                    placeholder="Your full name"
                    value={formData.full_name}
                    onChange={handleChange}
                    required
                  />
                </div>
              )}

              <div className="ledger-field">
                <label>Email address</label>
                <input
                  type="email"
                  name="email"
                  placeholder="you@example.com"
                  value={formData.email}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="ledger-field">
                <label>Password</label>
                <input
                  type="password"
                  name="password"
                  placeholder="Enter your password"
                  value={formData.password}
                  onChange={handleChange}
                  minLength="8"
                  required
                />
              </div>

              {message && (
                <p className="ledger-message">{message}</p>
              )}

              <button
                className="ledger-button"
                type="submit"
                disabled={loading}
              >
                {loading
                  ? "Please wait..."
                  : isLogin
                  ? "Sign in"
                  : "Create account"}
              </button>
            </form>

            <p className="ledger-auth-switch">
              {isLogin
                ? "Don't have an account?"
                : "Already registered?"}

              <button
                type="button"
                onClick={() => {
                  setIsLogin(!isLogin);
                  setMessage("");

                  setFormData({
                    full_name: "",
                    email: formData.email,
                    password: "",
                  });
                }}
              >
                {isLogin ? "Sign up" : "Log in"}
              </button>
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Main application
  return (
    <div className="ledger-page">
      <header className="ledger-header">
        <SweetyLogo href="#overview" />

        <nav className="ledger-nav">
          <a href="#overview">Overview</a>
          <a href="#new-entry">New entry</a>
          <a href="#reports">Reports</a>
          <a href="#history">History</a>
        </nav>

        <div className="ledger-account">
          <span>{user.full_name}</span>
          <button onClick={handleLogout}>Log out ↗</button>
        </div>
      </header>

      <main className="ledger-content" id="overview">
        <section className="ledger-intro">
          <div>
            <p className="ledger-label">YOUR PERSONAL HEALTH RECORD</p>

            <h1>
              A record of your
              <br />
              daily readings.
            </h1>

            <p>
              A simple place to keep track, understand your records,
              and stay organised.
            </p>
          </div>

          <div className="intro-date">
            <span>ISSUE DATE</span>
            <strong>{formatDate(getLocalDate())}</strong>
            <small>PERSONAL JOURNAL</small>
          </div>
        </section>

        <section className="ledger-workspace" id="new-entry">
          <div className="entry-column">
            <div className="ledger-section-heading">
              <span>01</span>
              <h2>{editingId ? "Edit entry" : "New entry"}</h2>
            </div>

            <p className="ledger-description">
              Enter a reading measured using your glucose device.
            </p>

            <form
              className="ledger-entry-form"
              onSubmit={handleReadingSubmit}
            >
              <div className="ledger-field">
                <label>DATE</label>
                <input
                  type="date"
                  name="reading_date"
                  value={readingForm.reading_date}
                  onChange={handleReadingChange}
                  required
               />
              </div>

              <div className="ledger-field">
                <label>TIME SLOT</label>
                <select
                  name="slot"
                  value={readingForm.slot}
                  onChange={handleReadingChange}
                  required
                >
                  <option value="">Select time slot</option>

                  {SLOTS.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
              </div>

              <div className="ledger-field">
                <label>GLUCOSE VALUE (MG/DL)</label>
                <input
                  type="number"
                  name="glucose_level"
                  placeholder="Enter value"
                  step="1"
                  value={readingForm.glucose_level}
                  onChange={handleReadingChange}
                />
              </div>

              <div className="ledger-form-actions">
                <button
                  type="submit"
                  className="ledger-button"
                  disabled={loading}
                >
                  {loading
                    ? "Saving..."
                    : editingId
                    ? "Update entry"
                    : "Save entry"}
                </button>

                {editingId && (
                  <button
                    type="button"
                    className="ledger-cancel"
                    onClick={handleCancelEdit}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>

            {readingMessage && (
              <p className="ledger-message">{readingMessage}</p>
            )}
          </div>

          <div className="entry-note">
            <span className="note-symbol">“</span>
            <p>
              Consistent records make it easier to look back
              at your daily readings.
            </p>
            <span className="note-caption">A NOTE FOR YOURSELF</span>
          </div>
        </section>

        <section className="ledger-reports" id="reports">
          <div className="ledger-section-heading">
            <span>02</span>
            <h2>Reading summary</h2>
          </div>

          <div className="report-toolbar">
            <div>
              <p className="ledger-label">DAILY REPORT</p>
              <strong>{formatDate(selectedDate)}</strong>
            </div>

            <input
              type="date"
              value={selectedDate}
              max={getLocalDate()}
              onChange={(e) => setSelectedDate(e.target.value)}
            />
          </div>

          {dashboardLoading ? (
            <p className="ledger-loading">Loading records...</p>
          ) : (
            <>
              <div className="ledger-stat-strip">
                <div className="ledger-stat-main">
                  <span>DAILY ENTRIES</span>
                  <strong>
                    {Number(dailyReport.total_readings) || 0}
                  </strong>
                  <small>Selected date</small>
                </div>

                <div className="ledger-stat">
                  <span>LOWEST</span>
                  <strong>
                    {dailyReport.lowest_reading ?? "—"}
                  </strong>
                  <small>mg/dL</small>
                </div>

                <div className="ledger-stat">
                  <span>HIGHEST</span>
                  <strong>
                    {dailyReport.highest_reading ?? "—"}
                  </strong>
                  <small>mg/dL</small>
                </div>

                <div className="ledger-stat">
                  <span>AVERAGE</span>
                  <strong>
                    {dailyReport.average_reading != null
                      ? Number(dailyReport.average_reading).toFixed(1)
                      : "—"}
                  </strong>
                  <small>mg/dL</small>
                </div>
              </div>

              <div className="period-reports">
                <div>
                  <span>MONTH TO DATE</span>
                  <strong>
                    {Number(monthReport.total_readings) || 0} readings
                  </strong>
                  <small>
                    Average:{" "}
                    {monthReport.average_reading != null
                      ? Number(monthReport.average_reading).toFixed(1)
                      : "—"}
                  </small>
                </div>

                <div>
                  <span>PREVIOUS MONTH</span>
                  <strong>
                    {Number(previousReport.total_readings) || 0} readings
                  </strong>
                  <small>
                    Average:{" "}
                    {previousReport.average_reading != null
                      ? Number(previousReport.average_reading).toFixed(1)
                      : "—"}
                  </small>
                </div>
              </div>
            </>
          )}

          <div className="day-records">
            <div className="day-records-heading">
              <h3>Entries for {formatDate(selectedDate)}</h3>
              <span>{selectedDayReadings.length} RECORDS</span>
            </div>

            {selectedDayReadings.length === 0 ? (
              <p className="ledger-empty">
                No readings have been recorded for this date.
              </p>
            ) : (
              selectedDayReadings.map((reading) => (
                <div className="day-record-row" key={reading.id}>
                  <span>{reading.slot}</span>
                  <strong>
                    {reading.glucose_level} <small>mg/dL</small>
                  </strong>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="ledger-history" id="history">
          <div className="ledger-section-heading">
            <span>03</span>
            <h2>Previous entries</h2>
          </div>

          <div className="history-meta">
            <span>YOUR READING REGISTER</span>
            <span>{readings.length} TOTAL RECORDS</span>
          </div>

          {dashboardLoading ? (
            <p className="ledger-loading">Loading history...</p>
          ) : readings.length === 0 ? (
            <div className="ledger-empty">
              Your reading register is empty. Add your first entry above.
            </div>
          ) : (
            <div className="ledger-table-wrap">
              <table className="ledger-table">
                <thead>
                  <tr>
                    <th>DATE</th>
                    <th>TIME SLOT</th>
                    <th>GLUCOSE VALUE</th>
                    <th>ACTIONS</th>
                  </tr>
                </thead>

                <tbody>
                  {readings.map((reading) => (
                    <tr key={reading.id}>
                      <td>
                        {formatDate(reading.reading_date.slice(0, 10))}
                      </td>

                      <td>{reading.slot}</td>

                      <td>
                        <strong>{reading.glucose_level}</strong> mg/dL
                      </td>

                      <td>
                        <div className="ledger-actions">
                          <button onClick={() => handleEdit(reading)}>
                            Edit
                          </button>

                          <button
                            className="delete-action"
                            onClick={() => handleDelete(reading.id)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <footer className="ledger-footer">
          <span>sweety. — Personal health record</span>
          <p>
            Records are intended for tracking purposes only.
            This application does not provide medical diagnosis.
          </p>
        </footer>
      </main>
    </div>
  );
}

export default App;