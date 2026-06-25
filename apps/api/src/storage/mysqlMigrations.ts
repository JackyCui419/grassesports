export const usersTableMigrationSql = `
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
`;

export const friendRequestsTableMigrationSql = `
CREATE TABLE IF NOT EXISTS friend_requests (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  requester_id VARCHAR(36) NOT NULL,
  recipient_id VARCHAR(36) NOT NULL,
  status VARCHAR(16) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  KEY idx_friend_requests_recipient_status_created (recipient_id, status, created_at),
  KEY idx_friend_requests_requester_status_created (requester_id, status, created_at),
  KEY idx_friend_requests_pair_status (requester_id, recipient_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

export const friendshipsTableMigrationSql = `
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
`;

export const matchRecordsTableMigrationSql = `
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
`;

export const userGameStatsTableMigrationSql = `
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
`;

export const trialFeedbackTableMigrationSql = `
CREATE TABLE IF NOT EXISTS trial_feedback (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  user_id VARCHAR(36) NOT NULL,
  category VARCHAR(32) NOT NULL,
  content TEXT NOT NULL,
  contact VARCHAR(120) NULL,
  page_path VARCHAR(255) NOT NULL,
  user_agent VARCHAR(300) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  KEY idx_trial_feedback_created (created_at),
  KEY idx_trial_feedback_user_created (user_id, created_at),
  KEY idx_trial_feedback_category_created (category, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

export const mysqlMigrations = [
  {
    id: "001_users",
    sql: usersTableMigrationSql
  },
  {
    id: "002_friend_requests",
    sql: friendRequestsTableMigrationSql
  },
  {
    id: "003_friendships",
    sql: friendshipsTableMigrationSql
  },
  {
    id: "004_match_records",
    sql: matchRecordsTableMigrationSql
  },
  {
    id: "005_user_game_stats",
    sql: userGameStatsTableMigrationSql
  },
  {
    id: "006_trial_feedback",
    sql: trialFeedbackTableMigrationSql
  }
] as const;
