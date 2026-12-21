const express = require("express");
const db = require("../db");
const {
    verifyToken,
    verifyApprovedTeacher
} = require("../middleware/auth");

const router = express.Router();

router.post("/check-in", verifyToken, verifyApprovedTeacher, (req, res) => {
    const sql = `
        INSERT INTO attendance
        (
            teacher_id,
            date,
            arrival_time,
            arrival_status,
            status
        )
        VALUES (
            ?,
            CURDATE(),
            CURTIME(),
            CASE
                WHEN CURTIME() <= '07:00:00' THEN 'Present'
                ELSE 'Late'
            END,
            'Present'
        )
    `;

    db.query(sql, [req.user.id], (err) => {
        if (err) {
            if (err.code === "ER_DUP_ENTRY") {
                return res.status(400).json({
                    message: "You have already checked in today."
                });
            }

            console.error("Check-in database error:", err.message);
            return res.status(500).json({
                message: "Check-in failed"
            });
        }

        return res.json({
            message: "Check-in successful"
        });
    });
});

router.put("/check-out", verifyToken, verifyApprovedTeacher, (req, res) => {
    const sql = `
        UPDATE attendance
        SET
            departure_time = CURTIME(),
            departure_status = CASE
                WHEN CURTIME() < '17:00:00'
                THEN 'Left Early'
                ELSE 'On Time'
            END
        WHERE teacher_id = ?
        AND date = CURDATE()
        AND departure_time IS NULL
    `;

    db.query(sql, [req.user.id], (err, result) => {
        if (err) {
            console.error("Check-out database error:", err.message);
            return res.status(500).json({
                message: "Check-out failed"
            });
        }

        if (result.affectedRows === 0) {
            return res.status(400).json({
                message: "You have not checked in today or have already checked out."
            });
        }

        return res.json({
            message: "Check-out successful"
        });
    });
});

router.get(
    "/today/:teacher_id",
    verifyToken,
    verifyApprovedTeacher,
    (req, res) => {
        if (Number(req.params.teacher_id) !== req.user.id) {
            return res.status(403).json({
                message: "You can only access your own attendance."
            });
        }

        const sql = `
            SELECT
                id,
                teacher_id,
                date,
                arrival_time,
                departure_time,
                arrival_status,
                departure_status,
                status
            FROM attendance
            WHERE teacher_id = ?
            AND date = CURDATE()
        `;

        db.query(sql, [req.user.id], (err, results) => {
            if (err) {
                console.error("Attendance lookup failed:", err.message);
                return res.status(500).json({
                    message: "Failed to get attendance"
                });
            }

            if (results.length === 0) {
                return res.json({
                    checked_in: false,
                    checked_out: false,
                    attendance: null
                });
            }

            const attendance = results[0];

            return res.json({
                checked_in: attendance.arrival_time !== null,
                checked_out: attendance.departure_time !== null,
                attendance
            });
        });
    }
);

module.exports = router;
