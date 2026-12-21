const mysql = require("mysql2");
const { database } = require("./config");

const db = mysql.createPool({
    ...database,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

db.getConnection((err, connection) => {
    if (err) {
        console.error("Database connection failed:", err.message);
    } else {
        console.log("MySQL database connected successfully!");
        connection.release();
    }
});

module.exports = db;