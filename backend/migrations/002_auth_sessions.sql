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
