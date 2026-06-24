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
