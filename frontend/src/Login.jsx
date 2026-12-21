import { useState } from "react";
import axios from "axios";
import schoolLogo from "../rts logo.webp";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

function Login({ onLogin }) {
    const [isRegistering, setIsRegistering] = useState(false);
    const [isRecovering, setIsRecovering] = useState(false);
    const [resetToken, setResetToken] = useState(() =>
        new URLSearchParams(window.location.hash.slice(1)).get("resetToken") || ""
    );
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showAuth, setShowAuth] = useState(() =>
        Boolean(new URLSearchParams(window.location.hash.slice(1)).get("resetToken"))
    );
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const handleSubmit = async (e) => {
        e.preventDefault();
        setMessage("");
        setError("");

        if (resetToken && password !== confirmPassword) {
            setError("Passwords do not match.");
            return;
        }

        const endpoint = isRegistering
            ? "register"
            : resetToken
                ? "reset-password"
                : isRecovering
                    ? "forgot-password"
                    : "login";
        const payload = isRegistering
            ? { name, email, username, password }
            : resetToken
                ? { token: resetToken, password, confirmPassword }
                : isRecovering
                    ? { username }
                    : { username, password };

        try {
            setLoading(true);

            const response = await axios.post(
                `${API_BASE_URL}/api/auth/${endpoint}`,
                payload
            );

            if (isRegistering) {
                setMessage(
                    "Registration received. Your account must be approved by an administrator before you can log in."
                );
                setPassword("");
                setIsRegistering(false);
                return;
            }

            if (isRecovering) {
                setMessage(response.data.message);
                return;
            }

            if (resetToken) {
                window.history.replaceState(null, "", window.location.pathname + window.location.search);
                setResetToken("");
                setPassword("");
                setConfirmPassword("");
                setIsRecovering(false);
                setMessage(response.data.message);
                return;
            }

            sessionStorage.setItem("token", response.data.token);
            sessionStorage.setItem(
                "teacher",
                JSON.stringify(response.data.teacher)
            );

            onLogin(response.data.teacher, response.data.message);

        } catch (error) {
            setError(
                error.response?.data?.message ||
                `${isRegistering ? "Registration" : "Login"} failed`
            );
        } finally {
            setLoading(false);
        }
    };

    const openAuth = (registering) => {
        setIsRegistering(registering);
        setIsRecovering(false);
        setShowAuth(true);
        setMessage("");
        setError("");
    };

    return (
        <main className="public-page page-enter">
            <header className="site-header">
                <a
                    className="brand"
                    href="#home"
                    onClick={(event) => {
                        event.preventDefault();
                        if (showAuth) {
                            setShowAuth(false);
                        }
                    }}
                >
                    <img src={schoolLogo} alt="Rise to Shine school logo" />
                    <span>
                        <strong>Rise to Shine</strong>
                        <small>Teacher Attendance</small>
                    </span>
                </a>
                <button className="button button-outline header-action" onClick={() => openAuth(false)}>
                    Staff sign in <span aria-hidden="true">→</span>
                </button>
            </header>

            {!showAuth ? (
                <section className="landing-hero page-enter" id="home" key="landing">
                    <div className="landing-background" aria-hidden="true">
                        <span className="landing-orb landing-orb-one" />
                        <span className="landing-orb landing-orb-two" />
                        <span className="landing-orb landing-orb-three" />
                    </div>
                    <div className="hero-copy">
                        <span className="eyebrow"><span className="status-dot" /> STAFF PORTAL</span>
                        <h1>Every school day,<br /><span>right on time.</span></h1>
                        <p className="hero-description">
                            A simple, secure place for Rise to Shine teachers to record attendance
                            and for administrators to keep the whole school in sync.
                        </p>
                        <div className="hero-actions">
                            <button className="button button-primary" onClick={() => openAuth(false)}>
                                Sign in to your account <span aria-hidden="true">→</span>
                            </button>
                            <button className="button button-text" onClick={() => openAuth(true)}>
                                New teacher? Request an account
                            </button>
                        </div>
                        <div className="hero-note">
                            <span className="secure-icon" aria-hidden="true">✓</span>
                            <span>Secure access for approved school staff</span>
                        </div>
                    </div>
                    <div className="hero-art" aria-label="Rise to Shine school">
                        <div className="hero-orbit orbit-one" />
                        <div className="hero-orbit orbit-two" />
                        <div className="hero-logo-card">
                            <img src={schoolLogo} alt="Rise to Shine school logo" />
                            <span>RISE TO SHINE</span>
                            <small>LEARN · GROW · SHINE</small>
                        </div>
                        <div className="floating-card floating-card-top">
                            <span className="floating-icon">✓</span>
                            <span><strong>Attendance made simple</strong><small>One quick check-in</small></span>
                        </div>
                        <div className="floating-card floating-card-bottom">
                            <span className="live-indicator" />
                            <span><strong>All in one place</strong><small>For teachers &amp; admins</small></span>
                        </div>
                    </div>
                </section>
            ) : (
                <section className="auth-layout page-enter" key={`${isRegistering}-${Boolean(resetToken)}-${isRecovering}`}>
                    <div className="auth-intro">
                        <button
                            className="back-link"
                            onClick={() => setShowAuth(false)}
                        >
                            <span aria-hidden="true">←</span> Back to home
                        </button>
                        <img className="auth-logo" src={schoolLogo} alt="Rise to Shine school logo" />
                        <span className="eyebrow">RISE TO SHINE STAFF PORTAL</span>
                        <h1>{isRegistering ? "Join your school community." : resetToken ? "Choose a new password." : isRecovering ? "Recover your password." : "Welcome back."}</h1>
                        <p>{isRegistering
                            ? "Request a teacher account to start recording your attendance."
                            : resetToken
                                ? "Set a new password for your staff account."
                                : isRecovering
                                    ? "Enter your username and we’ll email a reset link if a recovery address is registered."
                            : "Sign in to check in and manage your school day."}</p>
                    </div>
                    <div className="auth-card">
                        <div className="auth-card-heading">
                            <span className="eyebrow">{isRegistering ? "GET STARTED" : resetToken || isRecovering ? "ACCOUNT RECOVERY" : "STAFF ACCESS"}</span>
                            <h2>{isRegistering ? "Create your account" : resetToken ? "Reset password" : isRecovering ? "Forgot password" : "Sign in"}</h2>
                            <p>{isRegistering ? "Your account will need administrator approval." : resetToken || isRecovering ? "Reset links expire and can only be used once." : "Enter your staff account details below."}</p>
                        </div>

                        {message && <p className="form-message success-message" role="status">{message}</p>}
                        {error && <p className="form-message error-message" role="alert">{error}</p>}

                        <form className="auth-form" onSubmit={handleSubmit}>
                            {isRegistering && (
                                <div className="form-field">
                                    <label htmlFor="name">Full name</label>
                                    <input
                                        id="name"
                                        type="text"
                                        value={name}
                                        maxLength={100}
                                        autoComplete="name"
                                        placeholder="e.g. Alex Morgan"
                                        required
                                        onChange={(e) => setName(e.target.value)}
                                    />
                                </div>
                            )}
                            {isRegistering && (
                                <div className="form-field">
                                    <label htmlFor="email">Recovery email</label>
                                    <input
                                        id="email"
                                        type="email"
                                        value={email}
                                        maxLength={254}
                                        autoComplete="email"
                                        placeholder="you@example.com"
                                        required
                                        onChange={(e) => setEmail(e.target.value)}
                                    />
                                </div>
                            )}
                            {!resetToken && (
                                <div className="form-field">
                                    <label htmlFor="username">Username</label>
                                    <input
                                        id="username"
                                        type="text"
                                        value={username}
                                        maxLength={50}
                                        autoComplete="username"
                                        placeholder="Enter your username"
                                        required
                                        onChange={(e) => setUsername(e.target.value)}
                                    />
                                </div>
                            )}
                            {!isRecovering && (
                                <div className="form-field">
                                    <label htmlFor="password">{resetToken ? "New password" : "Password"}</label>
                                    <input
                                        id="password"
                                        type="password"
                                        value={password}
                                        minLength={isRegistering || resetToken ? 12 : undefined}
                                        autoComplete={isRegistering || resetToken ? "new-password" : "current-password"}
                                        placeholder={resetToken ? "Enter a new password" : "Enter your password"}
                                        required
                                        onChange={(e) => setPassword(e.target.value)}
                                    />
                                    {(isRegistering || resetToken) && <small>Use at least 12 characters.</small>}
                                </div>
                            )}
                            {resetToken && (
                                <div className="form-field">
                                    <label htmlFor="confirmPassword">Confirm new password</label>
                                    <input
                                        id="confirmPassword"
                                        type="password"
                                        value={confirmPassword}
                                        minLength={12}
                                        autoComplete="new-password"
                                        placeholder="Enter the new password again"
                                        required
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                    />
                                </div>
                            )}
                            <button className="button button-primary auth-submit" type="submit" disabled={loading}>
                                {loading
                                    ? (isRegistering ? "Creating account..." : resetToken ? "Resetting password..." : isRecovering ? "Sending reset link..." : "Signing in...")
                                    : (isRegistering ? "Request account" : resetToken ? "Reset password" : isRecovering ? "Send reset link" : "Sign in")}
                                {!loading && <span aria-hidden="true">→</span>}
                            </button>
                        </form>
                        {!isRegistering && !resetToken && (
                            <p className="auth-switch">
                                {isRecovering ? "Remembered your password?" : "Forgot your password?"}{" "}
                                <button type="button" onClick={() => {
                                    setIsRecovering(!isRecovering);
                                    setPassword("");
                                    setMessage("");
                                    setError("");
                                }}>
                                    {isRecovering ? "Sign in" : "Recover it"}
                                </button>
                            </p>
                        )}
                        {!isRecovering && !resetToken && (
                            <p className="auth-switch">
                                {isRegistering ? "Already have an account?" : "New to the staff portal?"}{" "}
                                <button type="button" onClick={() => openAuth(!isRegistering)}>
                                    {isRegistering ? "Sign in" : "Request an account"}
                                </button>
                            </p>
                        )}
                        {resetToken && (
                            <p className="auth-switch">
                                <button type="button" onClick={() => {
                                    window.history.replaceState(null, "", window.location.pathname + window.location.search);
                                    setResetToken("");
                                    setPassword("");
                                    setConfirmPassword("");
                                    setMessage("");
                                    setError("");
                                }}>
                                    Back to sign in
                                </button>
                            </p>
                        )}
                    </div>
                </section>
            )}

            <footer className="site-footer">
                <span>© {new Date().getFullYear()} Rise to Shine</span>
                <span>Made for our school community</span>
            </footer>
        </main>
    );
}

export default Login;