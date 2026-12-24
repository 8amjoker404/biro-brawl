USE biro_brawl;

ALTER TABLE users MODIFY google_sub VARCHAR(255) NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash VARCHAR(180) NULL;
SET @email_index_exists = (
  SELECT COUNT(*) FROM information_schema.statistics
  WHERE table_schema=DATABASE() AND table_name='users'
    AND column_name='email' AND non_unique=0
);
SET @email_index_sql = IF(
  @email_index_exists=0,
  'CREATE UNIQUE INDEX users_email_unique ON users(email)',
  'SELECT 1'
);
PREPARE email_index_statement FROM @email_index_sql;
EXECUTE email_index_statement;
DEALLOCATE PREPARE email_index_statement;
