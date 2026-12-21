
const express = require("express");
const bcrypt = require("bcrypt");
const db = require("../db");
const { MAX_ADMIN_COUNT, canCreateAdmin } = require("../adminLimit");

const {
    verifyToken,
    verifyAdmin
} = require("../middleware/auth");

const router = express.Router();

function getReportRange(period, dateValue) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateValue || "")) {
        return null;
    }

    const selectedDate = new Date(`${dateValue}T00:00:00.000Z`);
    if (Number.isNaN(selectedDate.getTime()) || selectedDate.toISOString().slice(0, 10) !== dateValue) {
        return null;
    }

    const startDate = new Date(selectedDate);
    if (period === "week") {
        const daysSinceMonday = (selectedDate.getUTCDay() + 6) % 7;
        startDate.setUTCDate(startDate.getUTCDate() - daysSinceMonday);
    } else {
        startDate.setUTCDate(1);
    }

    return {
        startDate: startDate.toISOString().slice(0, 10),
        endDate: dateValue
    };
}

router.get("/admin-count", verifyToken, verifyAdmin, (req, res) => {
    db.query(
        "SELECT COUNT(*) AS adminCount FROM teachers WHERE role = 'admin'",
        (err, results) => {
            if (err) {
                console.error("Admin count lookup failed:", err.message);
                return res.status(500).json({
                    message: "Could not load admin count"
                });
            }

            const adminCount = Number(results[0]?.adminCount || 0);
            const reached = adminCount >= MAX_ADMIN_COUNT;

            return res.json({
                adminCount,
                maxAdminCount: MAX_ADMIN_COUNT,
                reached,
                message: reached
                    ? `Admin limit reached. Only ${MAX_ADMIN_COUNT} admin accounts are allowed.`
                    : `Admins in use: ${adminCount} of ${MAX_ADMIN_COUNT}.`
            });
        }
    );
});

router.get("/notifications", verifyToken, verifyAdmin, async (req, res) => {
    try {
        const [notifications] = await db.promise().query(
            `SELECT n.id, n.type, n.teacher_name, n.teacher_username, n.created_at,
                    (r.notification_id IS NOT NULL) AS is_read
             FROM admin_notifications n
             LEFT JOIN admin_notification_reads r
                ON r.notification_id = n.id AND r.admin_id = ?
             ORDER BY n.created_at DESC, n.id DESC
             LIMIT 50`,
            [req.user.id]
        );
        const [[{ unreadCount }]] = await db.promise().query(
            `SELECT COUNT(*) AS unreadCount
             FROM admin_notifications n
             LEFT JOIN admin_notification_reads r
                ON r.notification_id = n.id AND r.admin_id = ?
             WHERE r.notification_id IS NULL`,
            [req.user.id]
        );

        return res.json({
            notifications,
            unreadCount: Number(unreadCount)
        });
    } catch (error) {
        console.error("Admin notification lookup failed:", error.message);
        return res.status(500).json({
            message: "Could not load admin notifications"
        });
    }
});

router.post("/notifications/read-all", verifyToken, verifyAdmin, async (req, res) => {
    try {
        await db.promise().query(
            `INSERT IGNORE INTO admin_notification_reads (notification_id, admin_id)
             SELECT id, ? FROM admin_notifications`,
            [req.user.id]
        );

        return res.json({
            message: "All notifications marked as read"
        });
    } catch (error) {
        console.error("Mark all notifications read failed:", error.message);
        return res.status(500).json({
            message: "Could not update notifications"
        });
    }
});

router.post("/notifications/:id/read", verifyToken, verifyAdmin, async (req, res) => {
    if (!/^[1-9]\d*$/.test(req.params.id) ||
        !Number.isSafeInteger(Number(req.params.id))) {
        return res.status(400).json({
            message: "Invalid notification ID"
        });
    }

    try {
        await db.promise().query(
            `INSERT IGNORE INTO admin_notification_reads (notification_id, admin_id)
             SELECT id, ? FROM admin_notifications WHERE id = ?`,
            [req.user.id, Number(req.params.id)]
        );

        return res.json({
            message: "Notification marked as read"
        });
    } catch (error) {
        console.error("Mark notification read failed:", error.message);
        return res.status(500).json({
            message: "Could not update notification"
        });
    }
});

router.post("/create-admin", verifyToken, verifyAdmin, async (req, res) => {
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
            message: "Name, valid email, username, and password are required. Password must be 12-72 UTF-8 bytes."
        });
    }

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanUsername = username.trim();

    if (cleanName.length > 100 || cleanUsername.length > 50) {
        return res.status(400).json({
            message: "Name or username is too long."
        });
    }

    db.query(
        "SELECT COUNT(*) AS total FROM teachers WHERE role = 'admin'",
        async (countErr, countResults) => {
            if (countErr) {
                console.error("Admin count check failed:", countErr.message);
                return res.status(500).json({
                    message: "Could not verify admin count"
                });
            }

            const currentAdminCount = Number(countResults[0]?.total || 0);

            if (!canCreateAdmin(currentAdminCount)) {
                return res.status(403).json({
                    message: `Admin limit reached. Only ${MAX_ADMIN_COUNT} admin accounts are allowed.`
                });
            }

            try {
                const hashedPassword = await bcrypt.hash(password, 10);

                db.query(
                    `INSERT INTO teachers (name, email, username, password, role)
                     VALUES (?, ?, ?, ?, 'admin')`,
                    [cleanName, cleanEmail, cleanUsername, hashedPassword],
                    (insertErr, result) => {
                        if (insertErr) {
                            if (insertErr.code === "ER_DUP_ENTRY") {
                                return res.status(409).json({
                                    message: "That username is already in use."
                                });
                            }

                            console.error("Admin creation failed:", insertErr.message);
                            return res.status(500).json({
                                message: "Could not create admin account"
                            });
                        }

                        return res.status(201).json({
                            message: "Admin account created successfully.",
                            admin: {
                                id: result.insertId,
                                name: cleanName,
                                username: cleanUsername,
                                role: "admin"
                            }
                        });
                    }
                );
            } catch (error) {
                console.error("Admin password hashing failed:", error.message);
                return res.status(500).json({
                    message: "Could not secure admin password"
                });
            }
        }
    );
});

router.get(
    "/pending-teachers",
    verifyToken,
    verifyAdmin,
    (req, res) => {
        db.query(
            `SELECT id, name, username
             FROM teachers
             WHERE role = 'teacher' AND approval_status = 'pending'
             ORDER BY name`,
            (err, results) => {
                if (err) {
                    console.error("Pending teacher lookup failed:", err.message);
                    return res.status(500).json({
                        message: "Could not load pending teacher requests"
                    });
                }

                return res.json({ teachers: results });
            }
        );
    }
);

async function handleTeacherDecision(req, res, decision) {
    const teacherId = Number(req.params.id);
    let connection;

    try {
        connection = await db.promise().getConnection();
        await connection.beginTransaction();
        const [teachers] = await connection.query(
            `SELECT name, username
             FROM teachers
             WHERE id = ? AND role = 'teacher' AND approval_status = 'pending'
             FOR UPDATE`,
            [teacherId]
        );

        if (teachers.length === 0) {
            await connection.rollback();
            return res.status(409).json({
                message: "Teacher request was already handled or no longer exists"
            });
        }

        const teacher = teachers[0];
        if (decision === "approve") {
            await connection.query(
                "UPDATE teachers SET approval_status = 'approved' WHERE id = ?",
                [teacherId]
            );
        } else {
            await connection.query(
                "DELETE FROM teachers WHERE id = ?",
                [teacherId]
            );
        }

        await connection.query(
            `INSERT INTO admin_notifications (type, teacher_name, teacher_username, admin_id)
             VALUES (?, ?, ?, ?)`,
            [`teacher_${decision}`, teacher.name, teacher.username, req.user.id]
        );
        await connection.commit();

        return res.json({
            message: decision === "approve"
                ? "Teacher approved successfully"
                : "Teacher request rejected and account deleted"
        });
    } catch (error) {
        if (connection) {
            try {
                await connection.rollback();
            } catch (rollbackError) {
                console.error("Teacher decision rollback failed:", rollbackError.message);
            }
        }
        console.error(`Teacher ${decision} failed:`, error.message);
        return res.status(500).json({
            message: decision === "approve"
                ? "Could not approve teacher"
                : "Could not reject teacher"
        });
    } finally {
        if (connection) {
            connection.release();
        }
    }
}

for (const decision of ["approve", "reject"]) {
    router.post(
        `/teachers/:id/${decision}`,
        verifyToken,
        verifyAdmin,
        (req, res, next) => {
            if (!/^[1-9]\d*$/.test(req.params.id) ||
                !Number.isSafeInteger(Number(req.params.id))) {
                return res.status(400).json({
                    message: "Invalid teacher ID"
                });
            }

            handleTeacherDecision(req, res, decision).catch(next);
        }
    );
}

// GET TEACHER ATTENDANCE FOR A SELECTED DATE
router.get("/reports", verifyToken, verifyAdmin, (req, res) => {
    const { period, date } = req.query;
    if (period !== "week" && period !== "month") {
        return res.status(400).json({
            message: "Invalid report period. Choose week or month."
        });
    }

    const range = getReportRange(period, date);
    if (!range) {
        return res.status(400).json({
            message: "Invalid date. Use a valid date in YYYY-MM-DD format."
        });
    }

    const sql = `
        SELECT
            teachers.id,
            teachers.name,
            teachers.username,
            COUNT(DISTINCT CASE
                WHEN attendance.arrival_time IS NOT NULL THEN attendance.date
            END) AS presentDays,
            COUNT(DISTINCT CASE
                WHEN attendance.arrival_status = 'Late' THEN attendance.date
            END) AS lateDays,
            COUNT(DISTINCT CASE
                WHEN attendance.arrival_time IS NOT NULL
                    AND attendance.departure_time IS NULL
                THEN attendance.date
            END) AS notCheckedOutDays
        FROM teachers
        LEFT JOIN attendance
            ON teachers.id = attendance.teacher_id
            AND attendance.date BETWEEN ? AND ?
        WHERE teachers.role = 'teacher'
            AND teachers.approval_status = 'approved'
            AND teachers.created_at < DATE_ADD(?, INTERVAL 1 DAY)
        GROUP BY teachers.id, teachers.name, teachers.username
        ORDER BY teachers.name
    `;

    db.query(sql, [range.startDate, range.endDate, range.endDate], (err, results) => {
        if (err) {
            console.error("Admin period report failed:", err.message);
            return res.status(500).json({
                message: "Failed to get attendance report"
            });
        }

        const teachers = results.map((teacher) => ({
            ...teacher,
            presentDays: Number(teacher.presentDays),
            lateDays: Number(teacher.lateDays),
            notCheckedOutDays: Number(teacher.notCheckedOutDays)
        }));

        return res.json({
            period,
            startDate: range.startDate,
            endDate: range.endDate,
            statistics: {
                totalTeachers: teachers.length,
                presentDays: teachers.reduce((total, teacher) => total + teacher.presentDays, 0),
                lateDays: teachers.reduce((total, teacher) => total + teacher.lateDays, 0),
                notCheckedOutDays: teachers.reduce((total, teacher) => total + teacher.notCheckedOutDays, 0)
            },
            teachers
        });
    });
});

router.get(
    "/today",
    verifyToken,
    verifyAdmin,
    (req, res) => {
        const date = req.query.date || null;

        if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
            return res.status(400).json({
                message: "Invalid date format. Use YYYY-MM-DD."
            });
        }

        if (date && !getReportRange("month", date)) {
            return res.status(400).json({
                message: "Invalid date. Use a valid date in YYYY-MM-DD format."
            });
        }

        const sql = `
            SELECT
                teachers.id,
                teachers.name,
                teachers.username,
                attendance.date,
                attendance.arrival_time,
                attendance.departure_time,
                attendance.arrival_status,
                attendance.departure_status,
                attendance.status
            FROM teachers
            LEFT JOIN attendance
                ON teachers.id = attendance.teacher_id
                AND attendance.date = COALESCE(?, CURDATE())
            WHERE teachers.role = 'teacher'
                AND teachers.approval_status = 'approved'
                AND teachers.created_at < DATE_ADD(COALESCE(?, CURDATE()), INTERVAL 1 DAY)
            ORDER BY teachers.name
        `;

        db.query(sql, [date, date], (err, results) => {
            if (err) {
                console.error("Admin attendance lookup failed:", err.message);
                return res.status(500).json({
                    message: "Failed to get attendance"
                });
            }

            let totalTeachers = results.length;
            let present = 0;
            let late = 0;
            let absent = 0;
            let notCheckedOut = 0;

            results.forEach((teacher) => {
                if (!teacher.arrival_time) {
                    absent++;
                    return;
                }

                present++;

                if (teacher.arrival_status === "Late") {
                    late++;
                }

                if (!teacher.departure_time) {
                    notCheckedOut++;
                }
            });

            res.json({
                selectedDate: date,
                statistics: {
                    totalTeachers,
                    present,
                    late,
                    absent,
                    notCheckedOut
                },
                attendance: results
            });
        });
    }
);

module.exports = router;
