CREATE TABLE IF NOT EXISTS friendships (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  user_a_id VARCHAR(36) NOT NULL,
  user_b_id VARCHAR(36) NOT NULL,
  pair_key VARCHAR(73) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  UNIQUE KEY uq_friendships_pair_key (pair_key),
  KEY idx_friendships_user_a (user_a_id),
  KEY idx_friendships_user_b (user_b_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
