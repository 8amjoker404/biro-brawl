PRAGMA foreign_keys=ON;
PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS ratings(token TEXT PRIMARY KEY, rating INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS competitors(token TEXT PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS duels(
  id TEXT PRIMARY KEY, a TEXT, b TEXT, at INTEGER, kind TEXT, friends INTEGER,
  winner INTEGER, names TEXT, recording TEXT, share TEXT UNIQUE
);
CREATE INDEX IF NOT EXISTS player_a ON duels(a,at);
CREATE INDEX IF NOT EXISTS player_b ON duels(b,at);
CREATE TABLE IF NOT EXISTS attendance(
  token TEXT NOT NULL REFERENCES ratings(token), day INTEGER NOT NULL,
  slot INTEGER NOT NULL CHECK(slot BETWEEN 1 AND 7), reward TEXT NOT NULL,
  PRIMARY KEY(token,day)
);
CREATE TABLE IF NOT EXISTS standings(
  token TEXT PRIMARY KEY REFERENCES ratings(token),
  trophies INTEGER NOT NULL DEFAULT 0 CHECK(trophies>=0),
  wins INTEGER NOT NULL DEFAULT 0, losses INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS trophy_order ON standings(trophies DESC,wins DESC);
CREATE TABLE IF NOT EXISTS biro_players(
  token TEXT PRIMARY KEY REFERENCES ratings(token),
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  pen INTEGER NOT NULL CHECK(pen>=0), avatar INTEGER NOT NULL CHECK(avatar BETWEEN 0 AND 10),
  style INTEGER NOT NULL CHECK(style BETWEEN 0 AND 2),
  enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1))
);
CREATE TABLE IF NOT EXISTS biro_training(
  token TEXT NOT NULL REFERENCES biro_players(token), strategy INTEGER NOT NULL,
  games INTEGER NOT NULL DEFAULT 0, wins INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(token,strategy)
);
CREATE TABLE IF NOT EXISTS online_intro(token TEXT PRIMARY KEY,seen_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS online_migrations(version INTEGER PRIMARY KEY);
INSERT OR IGNORE INTO ratings SELECT * FROM (VALUES ('bot:1',1000),('bot:2',1000),('bot:3',1000))
  WHERE NOT EXISTS(SELECT 1 FROM online_migrations WHERE version=5);
INSERT OR IGNORE INTO biro_players(token,name,pen,avatar,style) SELECT * FROM (VALUES
  ('bot:1','Tunde Bello',4,2,0),('bot:2','Amaka Okafor',1,5,1),('bot:3','Zainab Musa',3,8,2))
  WHERE NOT EXISTS(SELECT 1 FROM online_migrations WHERE version=5);
INSERT OR IGNORE INTO standings(token) SELECT token FROM ratings;
INSERT OR IGNORE INTO online_migrations VALUES(5);
