CREATE TABLE recommendations (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  audit_id INT UNSIGNED NOT NULL,
  issue_id INT UNSIGNED NULL,
  priority TINYINT UNSIGNED NOT NULL DEFAULT 4 COMMENT '1 = urgent … 4 = faible',
  title VARCHAR(255) NOT NULL,
  explanation TEXT NULL,
  how_to_fix TEXT NULL,
  source ENUM('gemini','openrouter','static') NOT NULL DEFAULT 'static',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_reco_audit FOREIGN KEY (audit_id) REFERENCES audits(id) ON DELETE CASCADE,
  CONSTRAINT fk_reco_issue FOREIGN KEY (issue_id) REFERENCES issues(id) ON DELETE SET NULL,
  INDEX idx_reco_audit (audit_id, priority)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
