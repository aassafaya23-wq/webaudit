CREATE TABLE audits (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NULL,
  trigger_type ENUM('manual','scheduled','demo') NOT NULL DEFAULT 'manual',

  -- ── File d'attente native MySQL 8 (exploitée à l'étape 4, SKIP LOCKED) ──
  status ENUM('pending','running','completed','failed') NOT NULL DEFAULT 'pending',
  progress TINYINT UNSIGNED NOT NULL DEFAULT 0,
  current_step VARCHAR(100) NULL,
  attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  locked_at DATETIME NULL,
  locked_by VARCHAR(100) NULL,
  error_message TEXT NULL,

  -- ── Scores (7 catégories, colonnes JSON pour les résultats bruts) ──
  global_score TINYINT UNSIGNED NULL,
  category_scores JSON NULL,
  raw_results JSON NULL,

  -- ── Anti-contournement quota (étapes 4 et 8) ──
  client_fp VARCHAR(64) NULL COMMENT 'SHA-256 du fingerprint ThumbmarkJS',
  client_ip VARCHAR(45) NULL COMMENT 'IPv4/IPv6 via trust proxy + req.ip',

  started_at DATETIME NULL,
  finished_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT fk_audits_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  CONSTRAINT fk_audits_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_audits_project_created (project_id, created_at),
  INDEX idx_audits_queue (status, created_at),
  INDEX idx_audits_fp (client_fp, created_at),
  INDEX idx_audits_ip (client_ip, created_at),
  INDEX idx_audits_user_quota (user_id, trigger_type, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
