CREATE DATABASE IF NOT EXISTS teacher_attendance;
USE teacher_attendance;

CREATE TABLE IF NOT EXISTS teachers (
    id INT NOT NULL AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(254) NULL,
    username VARCHAR(50) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    role ENUM('teacher', 'admin') NOT NULL DEFAULT 'teacher',
    approval_status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'approved',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT chk_admin_limit CHECK (
        role <> 'admin' OR (
            (SELECT COUNT(*) FROM (SELECT 1 FROM teachers t2 WHERE t2.role = 'admin' LIMIT 2) as admin_count) < 2
        )
    )
);

CREATE TABLE IF NOT EXISTS attendance (
    id INT NOT NULL AUTO_INCREMENT,
    teacher_id INT NOT NULL,
    date DATE NOT NULL,
    arrival_time TIME NULL,
    arrival_status ENUM('Present', 'Late') NULL,
    departure_time TIME NULL,
    departure_status ENUM('On Time', 'Left Early') NULL,
    status ENUM('Present', 'Absent') NOT NULL DEFAULT 'Present',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY unique_teacher_day (teacher_id, date),
    CONSTRAINT fk_attendance_teacher
        FOREIGN KEY (teacher_id) REFERENCES teachers(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS auth_sessions (
    session_id CHAR(36) NOT NULL,
    teacher_id INT NOT NULL,
    expires_at BIGINT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (session_id),
    KEY idx_auth_sessions_teacher_expiry (teacher_id, expires_at),
    CONSTRAINT fk_auth_sessions_teacher
        FOREIGN KEY (teacher_id) REFERENCES teachers(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
    token_hash CHAR(64) NOT NULL,
    teacher_id INT NOT NULL,
    expires_at BIGINT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (token_hash),
    KEY idx_password_reset_tokens_teacher_expiry (teacher_id, expires_at),
    CONSTRAINT fk_password_reset_tokens_teacher
        FOREIGN KEY (teacher_id) REFERENCES teachers(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS admin_notifications (
    id BIGINT NOT NULL AUTO_INCREMENT,
    type ENUM('teacher_request', 'teacher_approve', 'teacher_reject') NOT NULL,
    teacher_name VARCHAR(100) NOT NULL,
    teacher_username VARCHAR(50) NOT NULL,
    admin_id INT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_admin_notifications_created (created_at, id),
    CONSTRAINT fk_admin_notifications_admin
        FOREIGN KEY (admin_id) REFERENCES teachers(id)
        ON DELETE SET NULL
        ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS admin_notification_reads (
    notification_id BIGINT NOT NULL,
    admin_id INT NOT NULL,
    read_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (notification_id, admin_id),
    CONSTRAINT fk_admin_notification_reads_notification
        FOREIGN KEY (notification_id) REFERENCES admin_notifications(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
    CONSTRAINT fk_admin_notification_reads_admin
        FOREIGN KEY (admin_id) REFERENCES teachers(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
);

CREATE INDEX idx_teachers_role_status ON teachers(role, approval_status);
CREATE INDEX idx_attendance_teacher_date ON attendance(teacher_id, date);
