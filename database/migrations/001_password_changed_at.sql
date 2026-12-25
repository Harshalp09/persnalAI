-- Apply only to an existing VAANI database that predates password_changed_at.
ALTER TABLE users ADD COLUMN password_changed_at DATETIME NULL;
