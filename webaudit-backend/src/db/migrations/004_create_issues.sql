CREATE TABLE issues (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  audit_id INT UNSIGNED NOT NULL,
  category ENUM('security','speed','seo','content','geo','design','stack') NOT NULL,
  severity ENUM('critical','major','minor','info') NOT NULL,
  code VARCHAR(60) NOT NULL COMMENT 'Code interne documenté : SEO_MISSING_TITLE, SEC_NO_HSTS…',
  title VARCHAR(255) NOT NULL,
  details JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_issues_audit FOREIGN KEY (audit_id) REFERENCES audits(id) ON DELETE CASCADE,
  INDEX idx_issues_audit (audit_id, category, severity)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
