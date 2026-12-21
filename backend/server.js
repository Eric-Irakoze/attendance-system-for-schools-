const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const db = require("./db");
const {
    apiRateLimit,
    apiRateWindowMs,
    frontendOrigin,
    trustProxyHops
} = require("./config");
const attendanceRoutes = require("./routes/attendance");
const authRoutes = require("./routes/auth");
const adminRoutes = require("./routes/admin");

const app = express();

app.disable("x-powered-by");
app.set("trust proxy", trustProxyHops);

app.use(helmet({
    strictTransportSecurity: process.env.NODE_ENV === "production"
        ? undefined
        : false
}));
app.use(cors({
    origin: (origin, callback) => {
        callback(null, !origin || origin === frontendOrigin);
    },
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    maxAge: 600
}));
app.use("/api", rateLimit({
    windowMs: apiRateWindowMs,
    limit: apiRateLimit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        message: "Too many requests. Please wait a moment and try again."
    }
}));
app.use(express.json({ limit: "10kb" }));
app.use("/api/attendance", attendanceRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);

app.get("/health", (req, res) => {
    db.getConnection((err, connection) => {
        if (err) {
            console.error("Health check database error:", err.message);
            return res.status(500).json({
                status: "db_error",
                message: "Database unavailable",
            });
        }

        connection.release();
        res.json({
            status: "ok",
            database: "connected",
        });
    });
});

app.use((req, res) => {
    res.status(404).json({
        message: "Not found"
    });
});

app.use((error, req, res, next) => {
    if (res.headersSent) {
        return next(error);
    }

    if (error.type === "entity.parse.failed") {
        return res.status(400).json({
            message: "Invalid JSON request body"
        });
    }

    if (error.type === "entity.too.large") {
        return res.status(413).json({
            message: "Request body is too large"
        });
    }

    console.error("Unhandled API error:", error.message);
    return res.status(500).json({
        message: "Internal server error"
    });
});

const PORT = Number(process.env.PORT) || 5000;

if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`Server running on http://localhost:${PORT}`);
    });
}

module.exports = app;