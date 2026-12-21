
import { useEffect, useState } from "react";
import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

function AdminDashboard() {
    const [attendance, setAttendance] = useState([]);
    const [statistics, setStatistics] = useState({
        totalTeachers: 0,
        present: 0,
        late: 0,
        absent: 0,
        notCheckedOut: 0
    });

    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [pendingTeachers, setPendingTeachers] = useState([]);
    const [pendingLoading, setPendingLoading] = useState(true);
    const [pendingError, setPendingError] = useState("");
    const [pendingMessage, setPendingMessage] = useState("");
    const [adminLimitInfo, setAdminLimitInfo] = useState({
        adminCount: 0,
        maxAdminCount: 2,
        reached: false,
        message: ""
    });
    const [pendingActionId, setPendingActionId] = useState(null);
    const [reportMode, setReportMode] = useState("daily");
    const [periodTeachers, setPeriodTeachers] = useState([]);
    const [periodStatistics, setPeriodStatistics] = useState({
        totalTeachers: 0,
        presentDays: 0,
        lateDays: 0,
        notCheckedOutDays: 0
    });
    const [reportRange, setReportRange] = useState(null);

    const [selectedDate, setSelectedDate] = useState(() => {
        const today = new Date();
        const year = today.getFullYear();
        const month = String(today.getMonth() + 1).padStart(2, "0");
        const day = String(today.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;
    });

    const getAttendance = async () => {
        try {
            setLoading(true);

            const token = sessionStorage.getItem("token");

            const response = await axios.get(
                `${API_BASE_URL}/api/admin/${reportMode === "daily" ? "today" : "reports"}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    },
                    params: {
                        date: selectedDate,
                        ...(reportMode !== "daily" && {
                            period: reportMode === "weekly" ? "week" : "month"
                        })
                    }
                }
            );

            if (reportMode === "daily") {
                setStatistics(response.data.statistics);
                setAttendance(response.data.attendance);
            } else {
                setPeriodStatistics(response.data.statistics);
                setPeriodTeachers(response.data.teachers);
                setReportRange({
                    startDate: response.data.startDate,
                    endDate: response.data.endDate
                });
            }
            setError("");
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Could not load attendance. Check the backend."
            );
        } finally {
            setLoading(false);
        }
    };

    const getPendingTeachers = async () => {
        setPendingLoading(true);
        try {
            const token = sessionStorage.getItem("token");
            const response = await axios.get(
                `${API_BASE_URL}/api/admin/pending-teachers`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            setPendingTeachers(response.data.teachers);
            setPendingError("");
        } catch (err) {
            setPendingError(
                err.response?.data?.message ||
                "Could not load pending teacher requests."
            );
        } finally {
            setPendingLoading(false);
        }
    };

    const handleTeacherRequest = async (teacherId, action) => {
        setPendingActionId(teacherId);
        setPendingError("");
        setPendingMessage("");

        try {
            const token = sessionStorage.getItem("token");
            const response = await axios.post(
                `${API_BASE_URL}/api/admin/teachers/${teacherId}/${action}`,
                {},
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            setPendingMessage(response.data.message);
            await Promise.all([getPendingTeachers(), getAttendance()]);
        } catch (err) {
            setPendingError(
                err.response?.data?.message ||
                "Could not update teacher request."
            );
        } finally {
            setPendingActionId(null);
        }
    };

    useEffect(() => {
        const token = sessionStorage.getItem("token");
        let cancelled = false;

        axios.get(
            `${API_BASE_URL}/api/admin/admin-count`,
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        ).then((response) => {
            if (!cancelled) {
                setAdminLimitInfo(response.data);
            }
        }).catch((err) => {
            if (!cancelled) {
                console.error("Could not load admin count", err);
            }
        });

        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        let cancelled = false;
        const token = sessionStorage.getItem("token");

        axios.get(
            `${API_BASE_URL}/api/admin/${reportMode === "daily" ? "today" : "reports"}`,
            {
                headers: {
                    Authorization: `Bearer ${token}`
                },
                params: {
                    date: selectedDate,
                    ...(reportMode !== "daily" && {
                        period: reportMode === "weekly" ? "week" : "month"
                    })
                }
            }
        ).then((response) => {
            if (cancelled) {
                return;
            }

            if (reportMode === "daily") {
                setStatistics(response.data.statistics);
                setAttendance(response.data.attendance);
            } else {
                setPeriodStatistics(response.data.statistics);
                setPeriodTeachers(response.data.teachers);
                setReportRange({
                    startDate: response.data.startDate,
                    endDate: response.data.endDate
                });
            }
            setError("");
        }).catch((err) => {
            if (!cancelled) {
                setError(
                    err.response?.data?.message ||
                    "Could not load attendance. Check the backend."
                );
            }
        }).finally(() => {
            if (!cancelled) {
                setLoading(false);
            }
        });

        return () => {
            cancelled = true;
        };
    }, [reportMode, selectedDate]);

    useEffect(() => {
        let cancelled = false;
        const token = sessionStorage.getItem("token");

        axios.get(
            `${API_BASE_URL}/api/admin/pending-teachers`,
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        ).then((response) => {
            if (!cancelled) {
                setPendingTeachers(response.data.teachers);
                setPendingError("");
            }
        }).catch((err) => {
            if (!cancelled) {
                setPendingError(
                    err.response?.data?.message ||
                    "Could not load pending teacher requests."
                );
            }
        }).finally(() => {
            if (!cancelled) {
                setPendingLoading(false);
            }
        });

        return () => {
            cancelled = true;
        };
    }, []);

    const normalizedSearch = search.toLowerCase();
    const filteredAttendance = attendance.filter((teacher) =>
        teacher.name.toLowerCase().includes(normalizedSearch) ||
        teacher.username.toLowerCase().includes(normalizedSearch)
    );
    const filteredPeriodTeachers = periodTeachers.filter((teacher) =>
        teacher.name.toLowerCase().includes(normalizedSearch) ||
        teacher.username.toLowerCase().includes(normalizedSearch)
    );

    return (
        <main className="admin-content page-enter">
            <section className="admin-page-heading">
                <span className="eyebrow">SCHOOL OVERVIEW</span>
                <h1>Admin dashboard</h1>
                <p>Review staff requests and monitor daily attendance.</p>
            </section>
            <section className="admin-section requests-section">
                <div className="section-heading">
                    <div>
                        <span className="eyebrow">STAFF MANAGEMENT</span>
                        <h2>Teacher approval requests</h2>
                    </div>

                    <button className="button button-outline" onClick={getPendingTeachers} disabled={pendingLoading}>
                        {pendingLoading ? "Loading requests..." : "Refresh requests"}
                    </button>
                </div>

            {adminLimitInfo.message && (
                <p className={`form-message ${adminLimitInfo.reached ? "error-message" : "success-message"}`} role="status">
                    {adminLimitInfo.message}
                </p>
            )}
            {pendingMessage && <p className="form-message success-message" role="status">{pendingMessage}</p>}
            {pendingError && <p className="form-message error-message" role="alert">{pendingError}</p>}
            {pendingLoading ? (
                <p className="loading-state">Loading pending teacher requests...</p>
            ) : pendingTeachers.length === 0 ? (
                <p className="empty-state">No teacher requests are waiting for approval.</p>
            ) : (
                <ul className="request-list">
                    {pendingTeachers.map((teacher) => (
                        <li key={teacher.id} className="request-item">
                            <span className="request-avatar">{teacher.name.charAt(0).toUpperCase()}</span>
                            <span className="request-person"><strong>{teacher.name}</strong><small>{teacher.username}</small></span>
                            <button
                                className="button button-approve"
                                onClick={() => handleTeacherRequest(teacher.id, "approve")}
                                disabled={pendingActionId !== null}
                            >
                                {pendingActionId === teacher.id ? "Processing..." : "Approve"}
                            </button>{" "}
                            <button
                                className="button button-reject"
                                onClick={() => handleTeacherRequest(teacher.id, "reject")}
                                disabled={pendingActionId !== null}
                            >
                                Reject
                            </button>
                        </li>
                    ))}
                </ul>
            )}
            </section>

            <section className="admin-section report-section">
                <div className="section-heading report-heading">
                    <div>
                        <span className="eyebrow">ATTENDANCE INSIGHTS</span>
                        <h2>{reportMode === "daily" ? "Daily attendance report" : `${reportMode === "weekly" ? "Weekly" : "Monthly"} attendance report`}</h2>
                    </div>
                    <div className="report-controls">
                        <label className="date-label" htmlFor="report-date">{reportMode === "daily" ? "Report date" : "Through date"}</label>
                        <input
                            id="report-date"
                            type="date"
                            value={selectedDate}
                            max={new Date().getFullYear() + "-" +
                                String(new Date().getMonth() + 1).padStart(2, "0") + "-" +
                                String(new Date().getDate()).padStart(2, "0")}
                            onChange={(e) => {
                                setLoading(true);
                                setSelectedDate(e.target.value);
                            }}
                        />

                <button
                    className="button button-outline"
                    onClick={getAttendance}
                    disabled={loading}
                >
                    {loading ? "Loading..." : "Refresh report"}
                </button>
            </div>
                </div>

                <div className="report-period-tabs" role="group" aria-label="Attendance report period">
                    {["daily", "weekly", "monthly"].map((mode) => (
                        <button
                            className={`report-period-button ${reportMode === mode ? "selected" : ""}`}
                            type="button"
                            key={mode}
                            aria-pressed={reportMode === mode}
                            disabled={reportMode === mode}
                            onClick={() => {
                                setLoading(true);
                                setReportMode(mode);
                            }}
                        >
                            {mode.charAt(0).toUpperCase() + mode.slice(1)}
                        </button>
                    ))}
                </div>

            {error && (
                <div className="error-state">
                    <p>{error}</p>
                    <button className="button button-outline" onClick={getAttendance}>
                        Try again
                    </button>
                </div>
            )}

            {!error && (
                <>
                    {reportMode === "daily" ? (
                        <div className="stat-grid">
                            <div className="stat-card stat-total">
                                <span className="stat-icon">♙</span>
                                <span className="stat-label">Total teachers</span>
                                <strong>{statistics.totalTeachers}</strong>
                            </div>
                            <div className="stat-card stat-present">
                                <span className="stat-icon">✓</span>
                                <span className="stat-label">Present</span>
                                <strong>{statistics.present}</strong>
                            </div>
                            <div className="stat-card stat-late">
                                <span className="stat-icon">◷</span>
                                <span className="stat-label">Late</span>
                                <strong>{statistics.late}</strong>
                            </div>
                            <div className="stat-card stat-absent">
                                <span className="stat-icon">—</span>
                                <span className="stat-label">Absent</span>
                                <strong>{statistics.absent}</strong>
                            </div>
                            <div className="stat-card stat-checkout">
                                <span className="stat-icon">↗</span>
                                <span className="stat-label">Not checked out</span>
                                <strong>{statistics.notCheckedOut}</strong>
                            </div>
                        </div>
                    ) : (
                        <>
                            <p className="report-range-note">
                                {reportMode === "weekly" ? "Week to date" : "Month to date"}: {reportRange?.startDate || selectedDate} to {reportRange?.endDate || selectedDate}
                            </p>
                            <div className="stat-grid period-stat-grid">
                                <div className="stat-card stat-total">
                                    <span className="stat-label">Teachers</span>
                                    <strong>{periodStatistics.totalTeachers}</strong>
                                </div>
                                <div className="stat-card stat-present">
                                    <span className="stat-label">Attendance days</span>
                                    <strong>{periodStatistics.presentDays}</strong>
                                </div>
                                <div className="stat-card stat-late">
                                    <span className="stat-label">Late days</span>
                                    <strong>{periodStatistics.lateDays}</strong>
                                </div>
                                <div className="stat-card stat-checkout">
                                    <span className="stat-label">Missing checkouts</span>
                                    <strong>{periodStatistics.notCheckedOutDays}</strong>
                                </div>
                            </div>
                        </>
                    )}

                    <div className="teacher-table-heading">
                        <div>
                            <h3>{reportMode === "daily" ? "Teacher records" : "Teacher breakdown"}</h3>
                            <p>{reportMode === "daily" ? "Attendance status for each registered teacher." : "Attendance totals for each teacher in this period."}</p>
                        </div>
                        <input
                        className="search-input"
                        type="text"
                        placeholder="Search by name or username..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                    </div>

                    {loading ? (
                        <p className="loading-state">Loading attendance records...</p>
                    ) : (
                        <div className="table-wrap">
                            <table
                            >
                                <thead>
                                    {reportMode === "daily" ? (
                                        <tr>
                                            <th>Teacher</th>
                                            <th>Username</th>
                                            <th>Arrival</th>
                                            <th>Arrival Status</th>
                                            <th>Departure</th>
                                            <th>Departure Status</th>
                                        </tr>
                                    ) : (
                                        <tr>
                                            <th>Teacher</th>
                                            <th>Username</th>
                                            <th>Attendance days</th>
                                            <th>Late days</th>
                                            <th>No checkout</th>
                                        </tr>
                                    )}
                                </thead>

                                <tbody>
                                    {reportMode === "daily" && filteredAttendance.map((teacher) => (
                                        <tr key={teacher.id}>
                                            <td>{teacher.name}</td>
                                            <td>{teacher.username}</td>

                                            <td>
                                                {teacher.arrival_time || "-"}
                                            </td>

                                            <td>
                                                <span className={`table-status ${!teacher.arrival_time ? "status-absent" : (teacher.arrival_status || teacher.status || "Present").toLowerCase() === "late" ? "status-late" : "status-present"}`}>
                                                    {!teacher.arrival_time ? "Absent" : teacher.arrival_status || teacher.status || "Present"}
                                                </span>
                                            </td>

                                            <td>
                                                {teacher.departure_time || "-"}
                                            </td>

                                            <td>
                                                {teacher.departure_status || (teacher.arrival_time ? "Not checked out" : "-")}
                                            </td>
                                        </tr>
                                    ))}

                                    {reportMode !== "daily" && filteredPeriodTeachers.map((teacher) => (
                                        <tr key={teacher.id}>
                                            <td>{teacher.name}</td>
                                            <td>{teacher.username}</td>
                                            <td>{teacher.presentDays}</td>
                                            <td>{teacher.lateDays}</td>
                                            <td>{teacher.notCheckedOutDays}</td>
                                        </tr>
                                    ))}

                                    {(reportMode === "daily" ? filteredAttendance.length : filteredPeriodTeachers.length) === 0 && (
                                        <tr>
                                            <td className="no-results" colSpan={reportMode === "daily" ? 6 : 5}>
                                                No matching teachers found.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}
                </>
            )}
            </section>
        </main>
    );
}

export default AdminDashboard;
