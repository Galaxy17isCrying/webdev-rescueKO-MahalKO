ALTER TABLE users
  MODIFY COLUMN theme ENUM('light', 'dark', 'system') NOT NULL DEFAULT 'light';
