import { useEffect, useState } from "react";
import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

function AdminNotifications() {
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const loadNotifications = async () => {
        const token = sessionStorage.getItem("token");
        const response = await axios.get(
            `${API_BASE_URL}/api/admin/notifications`,
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        setNotifications(response.data.notifications);
        setUnreadCount(response.data.unreadCount);
        setError("");
    };

    const refreshNotifications = async () => {
        setLoading(true);
        try {
            await loadNotifications();
        } catch (requestError) {
            setError(
                requestError.response?.data?.message ||
                "Could not load system notifications."
            );
        } finally {
            setLoading(false);
        }
    };

    const markNotificationRead = async (notificationId) => {
        try {
            const token = sessionStorage.getItem("token");
            await axios.post(
                `${API_BASE_URL}/api/admin/notifications/${notificationId}/read`,
                {},
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );
            await loadNotifications();
        } catch (requestError) {
            setError(
                requestError.response?.data?.message ||
                "Could not update this notification."
            );
        }
    };

    const markAllRead = async () => {
        try {
            const token = sessionStorage.getItem("token");
            await axios.post(
                `${API_BASE_URL}/api/admin/notifications/read-all`,
                {},
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );
            await loadNotifications();
        } catch (requestError) {
            setError(
                requestError.response?.data?.message ||
                "Could not mark notifications as read."
            );
        }
    };

    useEffect(() => {
        let cancelled = false;
        const refresh = async () => {
            try {
                const token = sessionStorage.getItem("token");
                const response = await axios.get(
                    `${API_BASE_URL}/api/admin/notifications`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`
                        }
                    }
                );
                if (!cancelled) {
                    setNotifications(response.data.notifications);
                    setUnreadCount(response.data.unreadCount);
                    setError("");
                }
            } catch (requestError) {
                if (!cancelled) {
                    setError(
                        requestError.response?.data?.message ||
                        "Could not load system notifications."
                    );
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        };

        refresh();
        const intervalId = window.setInterval(refresh, 30000);

        return () => {
            cancelled = true;
            window.clearInterval(intervalId);
        };
    }, []);

    const descriptions = {
        teacher_request: "submitted a teacher registration request",
        teacher_approve: "was approved as a teacher",
        teacher_reject: "had their request rejected and account deleted"
    };

    return (
        <main className="admin-content page-enter">
            <section className="admin-page-heading">
                <span className="eyebrow">SYSTEM ACTIVITY</span>
                <h1>Notifications</h1>
                <p>Recent teacher registration requests and admin decisions.</p>
            </section>
            <section className="admin-section notification-section" aria-labelledby="notification-heading">
                <div className="section-heading">
                    <div>
                        <span className="eyebrow">NOTIFICATION HISTORY</span>
                        <h2 id="notification-heading">
                            {unreadCount} unread
                        </h2>
                    </div>
                    <div className="notification-controls">
                        <button
                            className="button button-outline"
                            onClick={refreshNotifications}
                            disabled={loading}
                        >
                            {loading ? "Refreshing..." : "Refresh"}
                        </button>
                        <button
                            className="button button-outline"
                            onClick={markAllRead}
                            disabled={unreadCount === 0}
                        >
                            Mark all read
                        </button>
                    </div>
                </div>
                {error && <p className="form-message error-message" role="alert">{error}</p>}
                {loading ? (
                    <p className="loading-state">Loading system notifications...</p>
                ) : notifications.length === 0 ? (
                    <p className="empty-state">No system notifications yet.</p>
                ) : (
                    <ul className="notification-list">
                        {notifications.map((notification) => (
                            <li
                                key={notification.id}
                                className={`notification-item ${notification.is_read ? "read" : "unread"}`}
                            >
                                <span className="notification-indicator" aria-hidden="true" />
                                <div className="notification-copy">
                                    <strong>{notification.teacher_name}</strong>
                                    <span>{descriptions[notification.type] || "generated a system event"}</span>
                                    <small>
                                        @{notification.teacher_username} · {new Date(notification.created_at).toLocaleString()}
                                    </small>
                                </div>
                                {!notification.is_read && (
                                    <button
                                        className="button button-outline notification-read-button"
                                        onClick={() => markNotificationRead(notification.id)}
                                    >
                                        Mark read
                                    </button>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </main>
    );
}

export default AdminNotifications;
