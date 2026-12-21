
const jwt = require("jsonwebtoken");
const db = require("../db");
const { jwtSecret } = require("../config");

// CHECK LOGIN
function verifyToken(req, res, next) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
            message: "Access denied. A valid token is required."
        });
    }

    const token = authHeader.split(" ")[1];

    if (!token) {
        return res.status(401).json({
            message: "Invalid token."
        });
    }

    try {
        const decoded = jwt.verify(token, jwtSecret);

        if (
            typeof decoded !== "object" ||
            typeof decoded.sid !== "string" ||
            !Number.isInteger(decoded.id)
        ) {
            return res.status(401).json({
                message: "Invalid or expired token."
            });
        }

        db.query(
            "SELECT session_id FROM auth_sessions WHERE session_id = ? AND teacher_id = ? AND expires_at > ?",
            [decoded.sid, decoded.id, Math.floor(Date.now() / 1000)],
            (err, sessions) => {
                if (err) {
                    console.error("Login session verification error:", err.message);
                    return res.status(500).json({
                        message: "Could not verify login session"
                    });
                }

                if (sessions.length === 0) {
                    return res.status(401).json({
                        message: "Your login session has ended. Please sign in again."
                    });
                }

                req.user = decoded;
                next();
            }
        );
    } catch (error) {
        return res.status(401).json({
            message: "Invalid or expired token."
        });
    }
}

// CHECK ADMIN
function verifyAdmin(req, res, next) {
    if (!req.user || req.user.role !== "admin") {
        return res.status(403).json({
            message: "Access denied. Admin only."
        });
    }

    next();
}

function verifyApprovedTeacher(req, res, next) {
    if (!req.user || req.user.role !== "teacher") {
        return res.status(403).json({
            message: "Access denied. Teacher account required."
        });
    }

    db.query(
        "SELECT approval_status FROM teachers WHERE id = ? AND role = 'teacher'",
        [req.user.id],
        (err, results) => {
            if (err) {
                console.error("Teacher approval check failed:", err.message);
                return res.status(500).json({
                    message: "Could not verify teacher account"
                });
            }

            if (results.length === 0 || results[0].approval_status !== "approved") {
                return res.status(403).json({
                    message: results[0]?.approval_status === "rejected"
                        ? "Your account was not approved. Contact the administrator."
                        : "Your account is awaiting administrator approval."
                });
            }

            next();
        }
    );
}

module.exports = {
    verifyToken,
    verifyAdmin,
    verifyApprovedTeacher
};
