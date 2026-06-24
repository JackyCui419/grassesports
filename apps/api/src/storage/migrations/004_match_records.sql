CREATE TABLE IF NOT EXISTS match_records (
  room_id VARCHAR(36) NOT NULL PRIMARY KEY,
  game_id VARCHAR(64) NOT NULL,
  game_key VARCHAR(64) NOT NULL,
  winner_user_id VARCHAR(36) NOT NULL,
  loser_user_id VARCHAR(36) NOT NULL,
  end_reason VARCHAR(16) NOT NULL,
  host_score INT NOT NULL,
  guest_score INT NOT NULL,
  created_at DATETIME(3) NOT NULL,
  KEY idx_match_records_winner (winner_user_id, created_at),
  KEY idx_match_records_loser (loser_user_id, created_at),
  KEY idx_match_records_game (game_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
