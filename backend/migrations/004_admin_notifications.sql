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
