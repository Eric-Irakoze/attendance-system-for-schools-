ALTER TABLE teachers
    ADD COLUMN approval_status ENUM('pending', 'approved', 'rejected')
    NOT NULL DEFAULT 'approved'
    AFTER role;
