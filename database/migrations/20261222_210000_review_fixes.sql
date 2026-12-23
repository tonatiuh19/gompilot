-- Deep review fixes: edit conflicts, publish timeouts, refund split, hashed IPs.
ALTER TABLE `social_posts` ADD COLUMN `revision` INT NOT NULL DEFAULT 1 AFTER `plan_id`;
ALTER TABLE `studio_designs` ADD COLUMN `revision` INT NOT NULL DEFAULT 1 AFTER `preview_url`;
ALTER TABLE `social_post_targets` ADD COLUMN `container_at` DATETIME DEFAULT NULL AFTER `container_id`;
ALTER TABLE `ai_jobs` ADD COLUMN `credits_extra` INT NOT NULL DEFAULT 0 AFTER `credits`;
-- Only a keyed hash of the IP is kept (see the privacy page). Old raw values are dropped.
UPDATE `audit_log` SET `ip_address` = NULL;
UPDATE `user_sessions` SET `ip_address` = NULL;
UPDATE `otp_codes` SET `ip_address` = NULL;
ALTER TABLE `audit_log` RENAME COLUMN `ip_address` TO `ip_hash`;
ALTER TABLE `user_sessions` RENAME COLUMN `ip_address` TO `ip_hash`;
ALTER TABLE `otp_codes` RENAME COLUMN `ip_address` TO `ip_hash`;
