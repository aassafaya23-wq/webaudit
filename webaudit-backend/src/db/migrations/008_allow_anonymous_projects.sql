-- Étape 9 — Audit sans compte (login optionnel)
-- Un projet peut désormais exister sans utilisateur (audit anonyme depuis la landing page).
-- L'audit est alors rattaché au projet via client_ip (déjà présent sur `audits`) pour
-- permettre l'anti-abus et, si l'utilisateur se connecte ensuite, le rattachement à son compte.

ALTER TABLE projects
  MODIFY user_id INT UNSIGNED NULL,
  ADD COLUMN client_ip VARCHAR(45) NULL AFTER user_id,
  ADD INDEX idx_projects_client_ip (client_ip, created_at);

-- Le FK existant (fk_projects_user) autorise déjà NULL une fois la colonne rendue nullable ;
-- ON DELETE CASCADE ne s'applique simplement pas quand user_id est NULL.
