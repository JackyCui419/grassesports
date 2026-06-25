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
