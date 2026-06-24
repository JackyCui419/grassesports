CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  nickname VARCHAR(16) NOT NULL,
  nickname_normalized VARCHAR(64) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  avatar_id VARCHAR(64) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  UNIQUE KEY uq_users_nickname_normalized (nickname_normalized),
  KEY idx_users_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
