USE biro_brawl;

-- Player accounts now authenticate through Google only. Keep the verified email
-- as profile data, but remove the obsolete player password storage.
SET @password_column_exists = (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema=DATABASE() AND table_name='users' AND column_name='password_hash'
);
SET @drop_password_sql = IF(
  @password_column_exists > 0,
  'ALTER TABLE users DROP COLUMN password_hash',
  'SELECT 1'
);
PREPARE drop_password_statement FROM @drop_password_sql;
EXECUTE drop_password_statement;
DEALLOCATE PREPARE drop_password_statement;

CREATE TABLE IF NOT EXISTS user_attendance (
  user_id BIGINT UNSIGNED NOT NULL,
  day BIGINT NOT NULL,
  slot TINYINT UNSIGNED NOT NULL CHECK (slot BETWEEN 1 AND 7),
  reward JSON NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, day),
  CONSTRAINT user_attendance_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX user_attendance_day_idx (day)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
