USE biro_brawl;

-- The API uses account:<user id>, bot:<id> or a guest UUID as its internal key.
-- No login credential or session hash is copied from MySQL sessions.
CREATE TABLE IF NOT EXISTS ratings (
  token VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  rating INT NOT NULL DEFAULT 1000
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS standings (
  token VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  trophies INT UNSIGNED NOT NULL DEFAULT 0,
  wins INT UNSIGNED NOT NULL DEFAULT 0,
  losses INT UNSIGNED NOT NULL DEFAULT 0,
  FOREIGN KEY (token) REFERENCES ratings(token) ON DELETE CASCADE,
  INDEX trophy_order (trophies,wins)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS competitors (
  token VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  name VARCHAR(64) NOT NULL,
  FOREIGN KEY (token) REFERENCES ratings(token) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS duels (
  id CHAR(36) PRIMARY KEY,
  a VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  b VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  at BIGINT UNSIGNED NOT NULL, kind VARCHAR(64) NOT NULL,
  friends TINYINT NOT NULL, winner TINYINT NOT NULL,
  names LONGTEXT NOT NULL, recording LONGTEXT NOT NULL, share CHAR(36) UNIQUE,
  INDEX player_a (a,at), INDEX player_b (b,at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS attendance (
  token VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  day BIGINT NOT NULL, slot TINYINT UNSIGNED NOT NULL,
  reward TEXT NOT NULL, PRIMARY KEY(token,day),
  FOREIGN KEY(token) REFERENCES ratings(token) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS biro_players (
  token VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  name VARCHAR(64) NOT NULL UNIQUE, pen INT UNSIGNED NOT NULL,
  avatar TINYINT UNSIGNED NOT NULL, style TINYINT UNSIGNED NOT NULL,
  enabled TINYINT UNSIGNED NOT NULL DEFAULT 1,
  FOREIGN KEY(token) REFERENCES ratings(token) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS biro_training (
  token VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  strategy TINYINT UNSIGNED NOT NULL, games INT UNSIGNED NOT NULL DEFAULT 0,
  wins INT UNSIGNED NOT NULL DEFAULT 0, PRIMARY KEY(token,strategy),
  FOREIGN KEY(token) REFERENCES biro_players(token) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS online_intro (
  token VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  seen_at BIGINT UNSIGNED NOT NULL,
  FOREIGN KEY(token) REFERENCES ratings(token) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS online_migrations (
  version INT PRIMARY KEY
) ENGINE=InnoDB;

-- Seed once. Reapplying this migration must preserve results, edits and deletions.
START TRANSACTION;
INSERT IGNORE INTO ratings(token,rating)
  SELECT seed.token,1000 FROM (
    SELECT 'bot:1' AS token UNION ALL SELECT 'bot:2' UNION ALL SELECT 'bot:3'
  ) seed WHERE NOT EXISTS (SELECT 1 FROM online_migrations WHERE version=5);
INSERT IGNORE INTO biro_players(token,name,pen,avatar,style)
  SELECT * FROM (
    SELECT 'bot:1' AS token,'Tunde Bello' AS name,4 AS pen,2 AS avatar,0 AS style
    UNION ALL SELECT 'bot:2','Amaka Okafor',1,5,1
    UNION ALL SELECT 'bot:3','Zainab Musa',3,8,2
  ) seed WHERE NOT EXISTS (SELECT 1 FROM online_migrations WHERE version=5);
INSERT IGNORE INTO standings(token) SELECT token FROM ratings;
INSERT IGNORE INTO online_migrations(version) VALUES (5);
COMMIT;
