CREATE TABLE IF NOT EXISTS user_game_stats (
  user_id VARCHAR(36) NOT NULL,
  game_id VARCHAR(64) NOT NULL,
  game_key VARCHAR(64) NOT NULL,
  wins INT NOT NULL DEFAULT 0,
  losses INT NOT NULL DEFAULT 0,
  updated_at DATETIME(3) NOT NULL,
  PRIMARY KEY (user_id, game_id),
  KEY idx_user_game_stats_user (user_id),
  KEY idx_user_game_stats_game (game_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
