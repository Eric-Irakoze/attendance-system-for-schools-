ALTER TABLE teachers
    ADD COLUMN email VARCHAR(254) NULL AFTER name;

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
