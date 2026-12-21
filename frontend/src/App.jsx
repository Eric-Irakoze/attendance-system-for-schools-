import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import Login from "./Login";
import AdminDashboard from "./AdminDashboard";
import AdminNotifications from "./AdminNotifications";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

function App() {
    const [theme, setTheme] = useState(() =>
        localStorage.getItem("theme") === "dark" ? "dark" : "light"
    );
    const [teacher, setTeacher] = useState(() => {
        if (new URLSearchParams(window.location.hash.slice(1)).has("resetToken")) {
            sessionStorage.removeItem("token");
            sessionStorage.removeItem("teacher");
            return null;
        }

        const savedTeacher = sessionStorage.getItem("teacher");

        return savedTeacher
            ? JSON.parse(savedTeacher)
            : null;
    });
    const [adminPage, setAdminPage] = useState("dashboard");

    const [attendance, setAttendance] = useState(null);
    const [loading, setLoading] = useState(true);
    const [loginNotice, setLoginNotice] = useState("");
    const [attendanceAction, setAttendanceAction] = useState("");
    const [attendanceMessage, setAttendanceMessage] = useState("");
    const [attendanceError, setAttendanceError] = useState("");

    useEffect(() => {
        document.documentElement.dataset.theme = teacher ? theme : "light";
        localStorage.setItem("theme", theme);
    }, [teacher, theme]);

    const toggleTheme = () => {
        setTheme((currentTheme) => currentTheme === "light" ? "dark" : "light");
    };

    const handleLogin = (teacherData, notice) => {
        setTeacher(teacherData);
        setAdminPage("dashboard");
        setLoginNotice(notice || "");
        setLoading(true);
    };

    const clearSession = useCallback(() => {
        sessionStorage.removeItem("token");
        sessionStorage.removeItem("teacher");
        setTeacher(null);
        setAdminPage("dashboard");
        setAttendance(null);
        setLoginNotice("");
        setLoading(false);
    }, []);

    const logout = () => {
        const token = sessionStorage.getItem("token");
        clearSession();

        if (!token || !navigator.onLine) {
            return;
        }

        axios.post(
            `${API_BASE_URL}/api/auth/logout`,
            {},
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        ).catch((error) => {
            console.error("Could not revoke login session:", error);
        });
    };

    useEffect(() => {
        const handleOffline = () => clearSession();

        window.addEventListener("offline", handleOffline);
        return () => window.removeEventListener("offline", handleOffline);
    }, [clearSession]);

    const navigateAdminPage = (page) => {
        setAdminPage(page);
    };

    const getAttendance = async () => {
        try {
            setLoading(true);

            const response = await axios.get(
                `${API_BASE_URL}/api/attendance/today/${teacher.id}`,
                {
                    headers: {
                        Authorization: `Bearer ${sessionStorage.getItem("token")}`
                    }
                }
            );

            setAttendance(response.data);

        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (!teacher || teacher.role !== "teacher") {
            return;
        }

        let cancelled = false;
        axios.get(
            `${API_BASE_URL}/api/attendance/today/${teacher.id}`,
            {
                headers: {
                    Authorization: `Bearer ${sessionStorage.getItem("token")}`
                }
            }
        ).then((response) => {
            if (!cancelled) {
                setAttendance(response.data);
            }
        }).catch((error) => {
            if (!cancelled) {
                console.error(error);
            }
        }).finally(() => {
            if (!cancelled) {
                setLoading(false);
            }
        });

        return () => {
            cancelled = true;
        };
    }, [teacher]);

    const checkIn = async () => {
        try {
            setAttendanceAction("check-in");
            setAttendanceError("");
            setAttendanceMessage("");
            const response = await axios.post(
                `${API_BASE_URL}/api/attendance/check-in`,
                {},
                {
                    headers: {
                        Authorization: `Bearer ${sessionStorage.getItem("token")}`
                    }
                }
            );

            setAttendanceMessage(response.data.message || "Check-in successful.");
            await getAttendance();

        } catch (error) {
            setAttendanceError(
                error.response?.data?.message ||
                "Check-in failed"
            );
        } finally {
            setAttendanceAction("");
        }
    };

    const checkOut = async () => {
        try {
            setAttendanceAction("check-out");
            setAttendanceError("");
            setAttendanceMessage("");
            const response = await axios.put(
                `${API_BASE_URL}/api/attendance/check-out`,
                {},
                {
                    headers: {
                        Authorization: `Bearer ${sessionStorage.getItem("token")}`
                    }
                }
            );

            setAttendanceMessage(response.data.message || "Check-out successful.");
            await getAttendance();

        } catch (error) {
            setAttendanceError(
                error.response?.data?.message ||
                "Check-out failed"
            );
        } finally {
            setAttendanceAction("");
        }
    };

    if (!teacher) {
        return <Login onLogin={handleLogin} />;
    }

    // ADMIN DASHBOARD
    if (teacher.role === "admin") {
        return (
            <div className="app-shell admin-shell page-enter">
                <aside className="admin-sidebar">
                    <div className="admin-sidebar-brand">
                        <span className="eyebrow">RISE TO SHINE</span>
                        <strong>Administration</strong>
                    </div>
                    <nav className="admin-navigation" aria-label="Admin pages">
                        <button
                            className={`admin-nav-link ${adminPage === "dashboard" ? "active" : ""}`}
                            type="button"
                            aria-current={adminPage === "dashboard" ? "page" : undefined}
                            onClick={() => navigateAdminPage("dashboard")}
                        >
                            Dashboard
                        </button>
                        <button
                            className={`admin-nav-link ${adminPage === "notifications" ? "active" : ""}`}
                            type="button"
                            aria-current={adminPage === "notifications" ? "page" : undefined}
                            onClick={() => navigateAdminPage("notifications")}
                        >
                            Notifications
                        </button>
                    </nav>
                </aside>
                <div className="admin-workspace">
                    <header className="dashboard-header">
                        <div>
                            <span className="eyebrow">RISE TO SHINE · STAFF PORTAL</span>
                            <p className="dashboard-header-title">
                                {adminPage === "notifications" ? "System notifications" : "Administration"}
                            </p>
                        </div>
                        <div className="header-controls">
                            <button className="button button-outline theme-toggle" onClick={toggleTheme} aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}>
                                <span aria-hidden="true">{theme === "light" ? "☾" : "☀"}</span>
                                {theme === "light" ? "Dark mode" : "Light mode"}
                            </button>
                            <button className="button button-outline" onClick={logout}>Log out</button>
                        </div>
                    </header>
                    {adminPage === "notifications"
                        ? <AdminNotifications />
                        : <AdminDashboard />}
                </div>
            </div>
        );
    }

    // TEACHER DASHBOARD
    return (
        <main className="app-shell teacher-shell page-enter">
            <header className="dashboard-header">
                <div>
                    <span className="eyebrow">RISE TO SHINE · STAFF PORTAL</span>
                    <p className="dashboard-header-title">Teacher attendance</p>
                </div>
                <div className="header-controls">
                    <button className="button button-outline theme-toggle" onClick={toggleTheme} aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}>
                        <span aria-hidden="true">{theme === "light" ? "☾" : "☀"}</span>
                        {theme === "light" ? "Dark mode" : "Light mode"}
                    </button>
                    <button className="button button-outline" onClick={logout}>Log out</button>
                </div>
            </header>
            <section className="teacher-welcome">
                <div>
                    <span className="eyebrow">YOUR DAILY OVERVIEW</span>
                    <h1>Good day, {teacher.name}</h1>
                    <p>Here’s your attendance for today.</p>
                </div>
                <span className="date-pill">{new Date().toLocaleDateString(undefined, {
                    weekday: "long", month: "long", day: "numeric", year: "numeric"
                })}</span>
            </section>
            {loginNotice && <p className="form-message success-message" role="status">{loginNotice}</p>}
            <section className="attendance-panel">
                <div className="panel-heading">
                    <div>
                        <span className="eyebrow">TODAY’S RECORD</span>
                        <h2>Attendance</h2>
                    </div>
                    <span className={`attendance-badge ${attendance?.checked_out ? "badge-complete" : attendance?.checked_in ? "badge-active" : "badge-pending"}`}>
                        <span className="status-dot" />
                        {attendance?.checked_out ? "Complete" : attendance?.checked_in ? "In progress" : "Not started"}
                    </span>
                </div>

                {loading ? (
                    <p className="loading-state">Loading attendance…</p>
                ) : attendance?.attendance ? (
                    <div className="attendance-details">
                        <div className="attendance-detail">
                            <span className="detail-icon">↘</span>
                            <span className="detail-copy"><small>ARRIVAL</small><strong>{attendance.attendance.arrival_time || "Not checked in"}</strong></span>
                            <span className="detail-status">{attendance.attendance.arrival_status || attendance.attendance.status || "—"}</span>
                        </div>
                        <div className="attendance-detail">
                            <span className="detail-icon">↗</span>
                            <span className="detail-copy"><small>DEPARTURE</small><strong>{attendance.attendance.departure_time || "Not checked out"}</strong></span>
                            <span className="detail-status">{attendance.attendance.departure_status || "—"}</span>
                        </div>
                    </div>
                ) : (
                    <div className="empty-attendance">
                        <span className="empty-icon">◷</span>
                        <div><strong>Your day starts here</strong><p>You have not checked in today.</p></div>
                    </div>
                )}

                <div className="attendance-actions">
                    {!attendance?.checked_in && (
                        <button className="button button-primary attendance-action-button" onClick={checkIn} disabled={attendanceAction !== "" || loading}>
                            {attendanceAction === "check-in" ? "Checking in..." : "Check in now"}
                            {attendanceAction !== "check-in" && <span aria-hidden="true">→</span>}
                        </button>
                    )}
                    {attendance?.checked_in && !attendance?.checked_out && (
                        <button className="button button-primary attendance-action-button" onClick={checkOut} disabled={attendanceAction !== "" || loading}>
                            {attendanceAction === "check-out" ? "Checking out..." : "Check out now"}
                            {attendanceAction !== "check-out" && <span aria-hidden="true">→</span>}
                        </button>
                    )}
                    {attendance?.checked_in && attendance?.checked_out && (
                        <p className="completion-note"><span aria-hidden="true">✓</span> Attendance completed for today.</p>
                    )}
                </div>
                {attendanceMessage && <p className="form-message success-message attendance-feedback" role="status">{attendanceMessage}</p>}
                {attendanceError && <p className="form-message error-message attendance-feedback" role="alert">{attendanceError}</p>}
            </section>
            <p className="dashboard-footnote">Your attendance is recorded securely for your school administrator.</p>
        </main>
    );
}

export default App;