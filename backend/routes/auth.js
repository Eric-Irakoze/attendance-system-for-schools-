
const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const nodemailer = require("nodemailer");
const { createHash, randomBytes, randomUUID } = require("crypto");
const { rateLimit } = require("express-rate-limit");
const db = require("../db");
const {
    frontendOrigin,
    jwtSecret,
    loginRateLimit,
    loginRateWindowMs,
    passwordResetDurationSeconds,
    sessionDurationSeconds,
    smtp
} = require("../config");
const { verifyToken } = require("../middleware/auth");

const router = express.Router();
const passwordResetLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 3,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        message: "Too many password recovery requests. Try again later."
    }
});
const passwordResetAttemptLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        message: "Too many password reset attempts. Try again later."
    }
});
const registrationLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        message: "Too many registration attempts. Try again later."
    }
});
const loginLimit = rateLimit({
    windowMs: loginRateWindowMs,
    limit: loginRateLimit,
    skipSuccessfulRequests: true,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        message: `Too many failed login attempts. Try again in ${Math.ceil(loginRateWindowMs / 60000)} minutes.`
    }
});
const resetMailer = smtp.host && smtp.from
    ? nodemailer.createTransport({
        host: smtp.host,
        port: smtp.port,
        secure: smtp.secure,
        ...(smtp.user && {
            auth: {
                user: smtp.user,
                pass: smtp.password
            }
        })
    })
    : null;

const genericRecoveryMessage =
    "If the account exists and has a recovery email, a reset link will be sent.";

router.post("/register", registrationLimit, async (req, res) => {
    const { name, email, username, password } = req.body || {};

    if (
        typeof name !== "string" ||
        typeof email !== "string" ||
        typeof username !== "string" ||
        typeof password !== "string" ||
        !name.trim() ||
        !email.trim() ||
        !username.trim() ||
        password.length < 12 ||
        Buffer.byteLength(password, "utf8") > 72 ||
        email.trim().length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
        return res.status(400).json({
            message: "Enter a valid email address, name, username and password of at least 12 characters and no more than 72 UTF-8 bytes"
        });
    }

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanUsername = username.trim();

    if (cleanName.length > 100 || cleanUsername.length > 50) {
        return res.status(400).json({
            message: "Name or username is too long"
        });
    }

    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        const connection = await db.promise().getConnection();

        try {
            await connection.beginTransaction();
            const [result] = await connection.query(
                `INSERT INTO teachers (name, email, username, password, role, approval_status)
                 VALUES (?, ?, ?, ?, 'teacher', 'pending')`,
                [cleanName, cleanEmail, cleanUsername, hashedPassword]
            );
            await connection.query(
                `INSERT INTO admin_notifications (type, teacher_name, teacher_username)
                 VALUES ('teacher_request', ?, ?)`,
                [cleanName, cleanUsername]
            );
            await connection.commit();

            return res.status(201).json({
                message: "Registration received. Please wait for an administrator to approve your account.",
                teacher: {
                    id: result.insertId,
                    name: cleanName,
                    username: cleanUsername,
                    role: "teacher",
                    approval_status: "pending"
                }
            });
        } catch (error) {
            try {
                await connection.rollback();
            } catch (rollbackError) {
                console.error("Teacher registration rollback failed:", rollbackError.message);
            }
            if (error.code === "ER_DUP_ENTRY") {
                return res.status(409).json({
                    message: "Username already exists"
                });
            }

            console.error("Teacher registration error:", error.message);
            return res.status(500).json({
                message: "Failed to register teacher"
            });
        } finally {
            connection.release();
        }
    } catch (error) {
        console.error("Password hashing error:", error.message);

        return res.status(500).json({
            message: "Failed to secure teacher password"
        });
    }
});

router.post("/forgot-password", passwordResetLimit, async (req, res) => {
    const { username } = req.body || {};

    if (typeof username !== "string" || !username.trim()) {
        return res.status(400).json({
            message: "Enter your username."
        });
    }

    if (!resetMailer || (smtp.user && !smtp.password)) {
        console.error("Password recovery email is unavailable because SMTP is not fully configured.");
        return res.status(503).json({
            message: "Password recovery is temporarily unavailable. Please contact an administrator."
        });
    }

    try {
        const [teachers] = await db.promise().query(
            "SELECT id, name, email FROM teachers WHERE username = ?",
            [username.trim()]
        );

        if (teachers.length === 0 || !teachers[0].email) {
            return res.json({ message: genericRecoveryMessage });
        }

        const teacher = teachers[0];
        const token = randomBytes(32).toString("hex");
        const tokenHash = createHash("sha256").update(token).digest("hex");
        const expiresAt = Math.floor(Date.now() / 1000) + passwordResetDurationSeconds;
        await db.promise().query(
            "DELETE FROM password_reset_tokens WHERE teacher_id = ?",
            [teacher.id]
        );
        await db.promise().query(
            `INSERT INTO password_reset_tokens (token_hash, teacher_id, expires_at)
             VALUES (?, ?, ?)`,
            [tokenHash, teacher.id, expiresAt]
        );
        const resetUrl = `${frontendOrigin.replace(/\/$/, "")}/#resetToken=${token}`;

        try {
            await resetMailer.sendMail({
                from: smtp.from,
                to: teacher.email,
                subject: "Reset your Teacher Attendance password",
                text: `Hello ${teacher.name},\n\nUse the link below to reset your password. This link expires in ${Math.ceil(passwordResetDurationSeconds / 60)} minutes and can only be used once.\n\n${resetUrl}\n\nIf you did not request a password reset, you can ignore this email.`
            });
        } catch (mailError) {
            await db.promise().query(
                "DELETE FROM password_reset_tokens WHERE token_hash = ?",
                [tokenHash]
            );
            console.error("Password recovery email delivery failed:", mailError.message);
            return res.json({ message: genericRecoveryMessage });
        }

        return res.json({ message: genericRecoveryMessage });
    } catch (error) {
        console.error("Password recovery request failed:", error.message);
        return res.status(500).json({
            message: "Could not process the password recovery request. Please try again later."
        });
    }
});

router.post("/reset-password", passwordResetAttemptLimit, async (req, res) => {
    const { token, password, confirmPassword } = req.body || {};

    if (
        typeof token !== "string" ||
        !/^[a-f0-9]{64}$/i.test(token) ||
        typeof password !== "string" ||
        typeof confirmPassword !== "string" ||
        password.length < 12 ||
        Buffer.byteLength(password, "utf8") > 72 ||
        password !== confirmPassword
    ) {
        return res.status(400).json({
            message: password !== confirmPassword
                ? "Passwords do not match."
                : "Use a valid reset link and a password of at least 12 characters and no more than 72 UTF-8 bytes."
        });
    }

    let connection;
    try {
        const passwordHash = await bcrypt.hash(password, 10);
        const tokenHash = createHash("sha256").update(token).digest("hex");
        connection = await db.promise().getConnection();
        await connection.beginTransaction();

        const [tokens] = await connection.query(
            `SELECT teacher_id
             FROM password_reset_tokens
             WHERE token_hash = ? AND expires_at > ?
             FOR UPDATE`,
            [tokenHash, Math.floor(Date.now() / 1000)]
        );

        if (tokens.length === 0) {
            await connection.rollback();
            return res.status(400).json({
                message: "This password reset link is invalid or has expired. Request a new one."
            });
        }

        const teacherId = tokens[0].teacher_id;
        await connection.query(
            "UPDATE teachers SET password = ? WHERE id = ?",
            [passwordHash, teacherId]
        );
        await connection.query(
            "DELETE FROM auth_sessions WHERE teacher_id = ?",
            [teacherId]
        );
        await connection.query(
            "DELETE FROM password_reset_tokens WHERE teacher_id = ?",
            [teacherId]
        );
        await connection.commit();

        return res.json({
            message: "Password reset successfully. Please sign in with your new password."
        });
    } catch (error) {
        if (connection) {
            try {
                await connection.rollback();
            } catch (rollbackError) {
                console.error("Password reset rollback failed:", rollbackError.message);
            }
        }
        console.error("Password reset failed:", error.message);
        return res.status(500).json({
            message: "Could not reset the password. Please try again."
        });
    } finally {
        if (connection) {
            connection.release();
        }
    }
});

// LOGIN
router.post("/login", loginLimit, (req, res) => {
    const { username, password } = req.body || {};

    if (
        typeof username !== "string" ||
        typeof password !== "string" ||
        !username.trim() ||
        !password
    ) {
        return res.status(400).json({
            message: "Username and password are required"
        });
    }

    const sql = `
        SELECT id, name, username, password, role, approval_status
        FROM teachers
        WHERE username = ?
    `;

    db.query(sql, [username.trim()], async (err, results) => {
        if (err) {
            console.error("Login database error:", err.message);

            return res.status(500).json({
                message: "Database error"
            });
        }

        if (results.length === 0) {
            return res.status(401).json({
                message: "Invalid username or password"
            });
        }

        const teacher = results[0];

        try {
            const passwordMatch = await bcrypt.compare(
                password,
                teacher.password
            );

            if (!passwordMatch) {
                return res.status(401).json({
                    message: "Invalid username or password"
                });
            }

            if (teacher.role === "teacher" && teacher.approval_status !== "approved") {
                const rejected = teacher.approval_status === "rejected";

                return res.status(403).json({
                    code: rejected ? "ACCOUNT_REJECTED" : "ACCOUNT_PENDING",
                    message: rejected
                        ? "Your account was not approved. Contact the administrator."
                        : "Your account is awaiting administrator approval."
                });
            }

            const sessionId = randomUUID();
            const expiresAt = Math.floor(Date.now() / 1000) + sessionDurationSeconds;
            const token = jwt.sign(
                {
                    id: teacher.id,
                    role: teacher.role,
                    sid: sessionId
                },
                jwtSecret,
                {
                    expiresIn: sessionDurationSeconds
                }
            );

            db.query(
                "INSERT INTO auth_sessions (session_id, teacher_id, expires_at) VALUES (?, ?, ?)",
                [sessionId, teacher.id, expiresAt],
                (sessionError) => {
                    if (sessionError) {
                        console.error("Login session creation error:", sessionError.message);
                        return res.status(500).json({
                            message: "Could not create a login session"
                        });
                    }

                    return res.json({
                        token,
                        teacher: {
                            id: teacher.id,
                            name: teacher.name,
                            username: teacher.username,
                            role: teacher.role,
                            approval_status: teacher.approval_status
                        },
                        message: teacher.role === "admin"
                            ? "Login successful."
                            : "Your account is approved. You can now use the attendance system."
                    });
                }
            );
        } catch (error) {
            console.error("Login password verification error:", error.message);

            return res.status(500).json({
                message: "Login failed"
            });
        }
    });
});

router.post("/logout", verifyToken, (req, res) => {
    db.query(
        "DELETE FROM auth_sessions WHERE session_id = ? AND teacher_id = ?",
        [req.user.sid, req.user.id],
        (err) => {
            if (err) {
                console.error("Logout session revocation error:", err.message);
                return res.status(500).json({
                    message: "Could not end the login session"
                });
            }

            return res.json({
                message: "Logged out successfully"
            });
        }
    );
});

module.exports = router;
