const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });

function requiredEnvironmentVariable(name) {
    const value = process.env[name];

    if (!value || !value.trim()) {
        throw new Error(`Required environment variable ${name} is not set.`);
    }

    return value;
}

const jwtSecret = requiredEnvironmentVariable("JWT_SECRET");

if (Buffer.byteLength(jwtSecret, "utf8") < 32) {
    throw new Error("JWT_SECRET must be at least 32 bytes long.");
}

const loginRateLimit = Number(process.env.LOGIN_RATE_LIMIT || 5);
const loginRateWindowMs = Number(process.env.LOGIN_RATE_WINDOW_MS || 15 * 60 * 1000);
const apiRateLimit = Number(process.env.API_RATE_LIMIT || 300);
const apiRateWindowMs = Number(process.env.API_RATE_WINDOW_MS || 15 * 60 * 1000);
const sessionDurationSeconds = Number(process.env.SESSION_DURATION_SECONDS || 24 * 60 * 60);
const passwordResetDurationSeconds = Number(process.env.PASSWORD_RESET_DURATION_SECONDS || 60 * 60);
const smtpPort = Number(process.env.SMTP_PORT || 587);
const trustProxyHops = Number(process.env.TRUST_PROXY_HOPS || 0);
const nodeEnvironment = process.env.NODE_ENV || "development";
const frontendOrigin = process.env.FRONTEND_ORIGIN ||
    (nodeEnvironment === "production" ? "" : "http://localhost:5173");

function validateFrontendOrigin(origin) {
    if (!origin) {
        throw new Error("FRONTEND_ORIGIN must be set in production.");
    }

    let parsedOrigin;
    try {
        parsedOrigin = new URL(origin);
    } catch {
        throw new Error("FRONTEND_ORIGIN must be a valid absolute URL.");
    }

    if (
        !["http:", "https:"].includes(parsedOrigin.protocol) ||
        parsedOrigin.origin !== origin.replace(/\/$/, "") ||
        parsedOrigin.username ||
        parsedOrigin.password
    ) {
        throw new Error("FRONTEND_ORIGIN must contain only the frontend scheme, host, and optional port.");
    }

    if (nodeEnvironment === "production" && parsedOrigin.protocol !== "https:") {
        throw new Error("FRONTEND_ORIGIN must use HTTPS in production.");
    }

    return parsedOrigin.origin;
}

const validatedFrontendOrigin = validateFrontendOrigin(frontendOrigin);

if (!Number.isInteger(loginRateLimit) || loginRateLimit < 1) {
    throw new Error("LOGIN_RATE_LIMIT must be a positive integer.");
}

if (!Number.isInteger(loginRateWindowMs) || loginRateWindowMs < 1) {
    throw new Error("LOGIN_RATE_WINDOW_MS must be a positive integer.");
}

if (!Number.isInteger(apiRateLimit) || apiRateLimit < 1) {
    throw new Error("API_RATE_LIMIT must be a positive integer.");
}

if (!Number.isInteger(apiRateWindowMs) || apiRateWindowMs < 1) {
    throw new Error("API_RATE_WINDOW_MS must be a positive integer.");
}

if (!Number.isInteger(trustProxyHops) || trustProxyHops < 0 || trustProxyHops > 10) {
    throw new Error("TRUST_PROXY_HOPS must be an integer between 0 and 10.");
}

if (!Number.isInteger(sessionDurationSeconds) || sessionDurationSeconds < 1) {
    throw new Error("SESSION_DURATION_SECONDS must be a positive integer.");
}

if (!Number.isInteger(passwordResetDurationSeconds) || passwordResetDurationSeconds < 1) {
    throw new Error("PASSWORD_RESET_DURATION_SECONDS must be a positive integer.");
}

if (!Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535) {
    throw new Error("SMTP_PORT must be a valid port number.");
}

module.exports = {
    jwtSecret,
    loginRateLimit,
    loginRateWindowMs,
    apiRateLimit,
    apiRateWindowMs,
    trustProxyHops,
    sessionDurationSeconds,
    passwordResetDurationSeconds,
    frontendOrigin: validatedFrontendOrigin,
    smtp: {
        host: process.env.SMTP_HOST || "",
        port: smtpPort,
        secure: process.env.SMTP_SECURE === "true",
        user: process.env.SMTP_USER || "",
        password: process.env.SMTP_PASSWORD || "",
        from: process.env.SMTP_FROM || process.env.SMTP_USER || ""
    },
    database: {
        host: requiredEnvironmentVariable("DB_HOST"),
        user: requiredEnvironmentVariable("DB_USER"),
        password: process.env.DB_PASSWORD || "",
        database: requiredEnvironmentVariable("DB_NAME")
    }
};
