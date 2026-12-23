-- Gompilot schema (source of truth). Every change: a file in database/migrations/ plus the same change here.

-- Platform switches edited in Command Center → Settings.
CREATE TABLE IF NOT EXISTS `system_settings` (
  `setting_key` VARCHAR(60) NOT NULL,
  `setting_value` VARCHAR(500) DEFAULT NULL,
  `description` VARCHAR(255) DEFAULT NULL,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`setting_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Plan catalog. Prices match the public site; limits are editable by the platform owner. max_posts_month 0 = unlimited.
CREATE TABLE IF NOT EXISTS `plans` (
  `plan_key` VARCHAR(20) NOT NULL,
  `name` VARCHAR(60) NOT NULL,
  `price_cents` INT NOT NULL DEFAULT 0,
  `currency` CHAR(3) NOT NULL DEFAULT 'usd',
  `is_public` TINYINT(1) NOT NULL DEFAULT 1,
  `max_brands` INT NOT NULL,
  `max_accounts` INT NOT NULL,
  `max_seats` INT NOT NULL,
  `max_posts_month` INT NOT NULL DEFAULT 0,
  `monthly_credits` INT NOT NULL DEFAULT 0,
  `stripe_price_id` VARCHAR(80) DEFAULT NULL,
  `sort_order` INT NOT NULL DEFAULT 0,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`plan_key`),
  UNIQUE KEY `uq_plans_price` (`stripe_price_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Everyone who signs in (passwordless). platform_role NULL = regular customer.
CREATE TABLE IF NOT EXISTS `users` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `public_id` CHAR(26) NOT NULL,
  `email` VARCHAR(190) NOT NULL,
  `full_name` VARCHAR(120) NOT NULL DEFAULT '',
  `locale` ENUM('en','es') NOT NULL DEFAULT 'en',
  `platform_role` ENUM('owner','admin','support','finance') DEFAULT NULL,
  `status` ENUM('active','suspended') NOT NULL DEFAULT 'active',
  `last_login_at` DATETIME DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_public` (`public_id`),
  UNIQUE KEY `uq_users_email` (`email`),
  KEY `idx_users_role` (`platform_role`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Sign-in codes, stored hashed.
CREATE TABLE IF NOT EXISTS `otp_codes` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `email` VARCHAR(190) NOT NULL,
  `email_key` VARCHAR(190) NOT NULL COMMENT 'canonical inbox: no +tags, no gmail dots',
  `code_hash` CHAR(64) NOT NULL,
  `attempts` INT NOT NULL DEFAULT 0,
  `expires_at` DATETIME NOT NULL,
  `consumed_at` DATETIME DEFAULT NULL,
  `ip_hash` VARCHAR(64) DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_otp_email` (`email`, `created_at`),
  KEY `idx_otp_key` (`email_key`, `created_at`),
  KEY `idx_otp_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- A customer workspace (company or agency). NULL limits = use the plan's.
CREATE TABLE IF NOT EXISTS `tenants` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `public_id` CHAR(26) NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `slug` VARCHAR(80) NOT NULL,
  `business_type` VARCHAR(20) DEFAULT NULL,
  `status` ENUM('active','suspended','archived') NOT NULL DEFAULT 'active',
  `locale` ENUM('en','es') NOT NULL DEFAULT 'en',
  `plan_key` VARCHAR(20) NOT NULL DEFAULT 'free',
  `max_brands` INT DEFAULT NULL,
  `max_accounts` INT DEFAULT NULL,
  `max_seats` INT DEFAULT NULL,
  `stripe_customer_id` VARCHAR(80) DEFAULT NULL,
  `stripe_subscription_id` VARCHAR(80) DEFAULT NULL,
  `subscription_status` VARCHAR(30) NOT NULL DEFAULT 'none',
  `current_period_end` DATETIME DEFAULT NULL,
  `cancel_at_period_end` TINYINT(1) NOT NULL DEFAULT 0,
  `past_due_since` DATETIME DEFAULT NULL,
  `created_by` BIGINT UNSIGNED DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_tenants_public` (`public_id`),
  UNIQUE KEY `uq_tenants_slug` (`slug`),
  UNIQUE KEY `uq_tenants_customer` (`stripe_customer_id`),
  KEY `idx_tenants_status` (`status`, `created_at`),
  CONSTRAINT `fk_tenants_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Opaque cookie sessions (sha256 of the token).
CREATE TABLE IF NOT EXISTS `user_sessions` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `token_hash` CHAR(64) NOT NULL,
  `active_tenant_id` BIGINT UNSIGNED DEFAULT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `ip_hash` VARCHAR(64) DEFAULT NULL,
  `user_agent` VARCHAR(255) DEFAULT NULL,
  `expires_at` DATETIME NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_sessions_token` (`token_hash`),
  KEY `idx_sessions_expires` (`expires_at`),
  CONSTRAINT `fk_user_sessions_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Who belongs to a workspace. all_brands 0 = only the brands in member_brands (always the case for clients).
CREATE TABLE IF NOT EXISTS `tenant_members` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `role` ENUM('owner','admin','editor','viewer','client') NOT NULL,
  `all_brands` TINYINT(1) NOT NULL DEFAULT 1,
  `status` ENUM('active','removed') NOT NULL DEFAULT 'active',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_members` (`tenant_id`, `user_id`),
  KEY `idx_members_user` (`user_id`),
  CONSTRAINT `fk_tenant_members_tenant_id` FOREIGN KEY (`tenant_id`) REFERENCES `tenants` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_tenant_members_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- One client or brand inside a workspace: its own accounts, voice, approvals and calendar.
CREATE TABLE IF NOT EXISTS `brands` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `industry` VARCHAR(80) DEFAULT NULL,
  `timezone` VARCHAR(64) NOT NULL DEFAULT 'America/Mexico_City',
  `language` ENUM('en','es') NOT NULL DEFAULT 'en',
  `require_approval` TINYINT(1) NOT NULL DEFAULT 1,
  `weekly_goal` INT NOT NULL DEFAULT 3,
  `kit` JSON DEFAULT NULL COMMENT 'BrandKit: colors, voice, audience, avoid, logo_url, font',
  `status` ENUM('active','archived') NOT NULL DEFAULT 'active',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_brands_tenant` (`tenant_id`, `status`, `name`),
  CONSTRAINT `fk_brands_tenant_id` FOREIGN KEY (`tenant_id`) REFERENCES `tenants` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Brand access for members with all_brands = 0.
CREATE TABLE IF NOT EXISTS `member_brands` (
  `member_id` BIGINT UNSIGNED NOT NULL,
  `brand_id` BIGINT UNSIGNED NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`member_id`, `brand_id`),
  KEY `idx_member_brands_brand` (`brand_id`),
  CONSTRAINT `fk_member_brands_member_id` FOREIGN KEY (`member_id`) REFERENCES `tenant_members` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_member_brands_brand_id` FOREIGN KEY (`brand_id`) REFERENCES `brands` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Pending team and client invitations.
CREATE TABLE IF NOT EXISTS `tenant_invites` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL,
  `email` VARCHAR(190) NOT NULL,
  `role` ENUM('admin','editor','viewer','client') NOT NULL,
  `all_brands` TINYINT(1) NOT NULL DEFAULT 1,
  `brand_ids` JSON DEFAULT NULL,
  `token_hash` CHAR(64) NOT NULL,
  `status` ENUM('pending','accepted','revoked') NOT NULL DEFAULT 'pending',
  `invited_by` BIGINT UNSIGNED DEFAULT NULL,
  `expires_at` DATETIME NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_invites_token` (`token_hash`),
  KEY `idx_invites_tenant` (`tenant_id`, `status`),
  KEY `idx_invites_email` (`email`, `status`),
  CONSTRAINT `fk_tenant_invites_tenant_id` FOREIGN KEY (`tenant_id`) REFERENCES `tenants` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- AI credit balance: monthly_balance resets each month, extra_balance never expires.
CREATE TABLE IF NOT EXISTS `tenant_credits` (
  `tenant_id` BIGINT UNSIGNED NOT NULL,
  `monthly_balance` INT NOT NULL DEFAULT 0,
  `extra_balance` INT NOT NULL DEFAULT 0,
  `period` CHAR(7) NOT NULL DEFAULT '',
  `granted_monthly` INT NOT NULL DEFAULT 0,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`tenant_id`),
  CONSTRAINT `fk_tenant_credits_tenant_id` FOREIGN KEY (`tenant_id`) REFERENCES `tenants` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Append-only history of every credit movement.
CREATE TABLE IF NOT EXISTS `credit_ledger` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL,
  `user_id` BIGINT UNSIGNED DEFAULT NULL,
  `delta` INT NOT NULL,
  `reason` VARCHAR(40) NOT NULL,
  `job_id` BIGINT UNSIGNED DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_ledger_tenant` (`tenant_id`, `id`),
  KEY `idx_ledger_created` (`created_at`),
  CONSTRAINT `fk_credit_ledger_tenant_id` FOREIGN KEY (`tenant_id`) REFERENCES `tenants` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Stripe invoices mirrored from webhooks.
CREATE TABLE IF NOT EXISTS `payments` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL,
  `provider_payment_id` VARCHAR(120) NOT NULL,
  `amount_cents` INT NOT NULL,
  `currency` CHAR(3) NOT NULL,
  `status` ENUM('pending','succeeded','failed','refunded') NOT NULL,
  `hosted_invoice_url` VARCHAR(1024) DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_payments_provider` (`provider_payment_id`),
  KEY `idx_payments_tenant` (`tenant_id`, `id`),
  KEY `idx_payments_created` (`created_at`, `status`),
  CONSTRAINT `fk_payments_tenant_id` FOREIGN KEY (`tenant_id`) REFERENCES `tenants` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Connected Pages and Instagram accounts. Tokens are AES-256-GCM sealed (SOCIAL_KEYS_JSON). network is VARCHAR so new networks need no ALTER.
CREATE TABLE IF NOT EXISTS `social_accounts` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL,
  `brand_id` BIGINT UNSIGNED NOT NULL,
  `network` VARCHAR(20) NOT NULL,
  `external_id` VARCHAR(64) NOT NULL,
  `parent_external_id` VARCHAR(64) DEFAULT NULL COMMENT 'Instagram: the linked Page',
  `name` VARCHAR(255) NOT NULL DEFAULT '',
  `username` VARCHAR(255) DEFAULT NULL,
  `picture_url` VARCHAR(2048) DEFAULT NULL,
  `token_enc` VARBINARY(4096) DEFAULT NULL,
  `token_key_id` VARCHAR(16) DEFAULT NULL,
  `scopes` JSON DEFAULT NULL,
  `status` ENUM('active','reconnect_required','disconnected') NOT NULL DEFAULT 'active',
  `last_error` VARCHAR(500) DEFAULT NULL,
  `connected_by` BIGINT UNSIGNED DEFAULT NULL,
  `last_checked_at` DATETIME DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_accounts_ext` (`brand_id`, `network`, `external_id`),
  KEY `idx_accounts_tenant` (`tenant_id`, `status`),
  KEY `idx_accounts_check` (`status`, `last_checked_at`),
  CONSTRAINT `fk_social_accounts_tenant_id` FOREIGN KEY (`tenant_id`) REFERENCES `tenants` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_social_accounts_brand_id` FOREIGN KEY (`brand_id`) REFERENCES `brands` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Short-lived sealed list of Pages returned by Meta, until the user picks which to connect.
CREATE TABLE IF NOT EXISTS `meta_connections` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `public_id` CHAR(26) NOT NULL,
  `tenant_id` BIGINT UNSIGNED NOT NULL,
  `brand_id` BIGINT UNSIGNED NOT NULL,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `payload_enc` MEDIUMBLOB NOT NULL,
  `key_id` VARCHAR(16) NOT NULL,
  `expires_at` DATETIME NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_metaconn_public` (`public_id`),
  KEY `idx_metaconn_expires` (`expires_at`),
  CONSTRAINT `fk_meta_connections_brand_id` FOREIGN KEY (`brand_id`) REFERENCES `brands` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- A post and its lifecycle. scheduled_at is UTC.
CREATE TABLE IF NOT EXISTS `social_posts` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL,
  `brand_id` BIGINT UNSIGNED NOT NULL,
  `post_type` VARCHAR(20) NOT NULL,
  `caption` TEXT,
  `link_url` VARCHAR(1024) DEFAULT NULL,
  `status` ENUM('draft','pending_approval','scheduled','publishing','published','partially_failed','failed','canceled') NOT NULL DEFAULT 'draft',
  `scheduled_at` DATETIME DEFAULT NULL,
  `created_by` BIGINT UNSIGNED DEFAULT NULL,
  `approved_by` BIGINT UNSIGNED DEFAULT NULL,
  `approved_at` DATETIME DEFAULT NULL,
  `plan_id` BIGINT UNSIGNED DEFAULT NULL,
  `revision` INT NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_posts_brand_sched` (`tenant_id`, `brand_id`, `scheduled_at`),
  KEY `idx_posts_tenant_status` (`tenant_id`, `status`, `scheduled_at`),
  KEY `idx_posts_due` (`status`, `scheduled_at`),
  CONSTRAINT `fk_social_posts_tenant_id` FOREIGN KEY (`tenant_id`) REFERENCES `tenants` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_social_posts_brand_id` FOREIGN KEY (`brand_id`) REFERENCES `brands` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Ordered media of a post (public URLs that Meta downloads).
CREATE TABLE IF NOT EXISTS `social_post_media` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `post_id` BIGINT UNSIGNED NOT NULL,
  `position` INT NOT NULL DEFAULT 0,
  `kind` ENUM('image','video') NOT NULL,
  `url` VARCHAR(1024) NOT NULL,
  `mime_type` VARCHAR(100) DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_post_media` (`post_id`, `position`),
  CONSTRAINT `fk_social_post_media_post_id` FOREIGN KEY (`post_id`) REFERENCES `social_posts` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- One publish unit per (post, account). The cron worker drives this state machine.
CREATE TABLE IF NOT EXISTS `social_post_targets` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `post_id` BIGINT UNSIGNED NOT NULL,
  `account_id` BIGINT UNSIGNED NOT NULL,
  `status` ENUM('pending','processing','published','failed','canceled') NOT NULL DEFAULT 'pending',
  `container_id` VARCHAR(64) DEFAULT NULL,
  `container_at` DATETIME DEFAULT NULL,
  `remote_id` VARCHAR(100) DEFAULT NULL,
  `permalink` VARCHAR(1024) DEFAULT NULL,
  `attempts` INT NOT NULL DEFAULT 0,
  `next_attempt_at` DATETIME DEFAULT NULL,
  `locked_until` DATETIME DEFAULT NULL,
  `last_error` VARCHAR(500) DEFAULT NULL,
  `published_at` DATETIME DEFAULT NULL,
  `comments_synced_at` DATETIME DEFAULT NULL,
  `insights_synced_at` DATETIME DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_targets` (`post_id`, `account_id`),
  KEY `idx_targets_due` (`status`, `next_attempt_at`),
  KEY `idx_targets_published` (`status`, `published_at`),
  KEY `idx_targets_account` (`account_id`),
  CONSTRAINT `fk_social_post_targets_post_id` FOREIGN KEY (`post_id`) REFERENCES `social_posts` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_social_post_targets_account_id` FOREIGN KEY (`account_id`) REFERENCES `social_accounts` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Append-only log of publish steps (support and debugging).
CREATE TABLE IF NOT EXISTS `social_publish_log` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `target_id` BIGINT UNSIGNED NOT NULL,
  `step` VARCHAR(40) NOT NULL,
  `ok` TINYINT(1) NOT NULL DEFAULT 1,
  `detail` VARCHAR(1000) DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_publog_target` (`target_id`, `id`),
  CONSTRAINT `fk_social_publish_log_target_id` FOREIGN KEY (`target_id`) REFERENCES `social_post_targets` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Expiring links so a client can approve without an account. post_ids NULL = every post of the brand waiting for approval.
CREATE TABLE IF NOT EXISTS `approval_links` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL,
  `brand_id` BIGINT UNSIGNED NOT NULL,
  `label` VARCHAR(120) NOT NULL DEFAULT '',
  `token_hash` CHAR(64) NOT NULL,
  `post_ids` JSON DEFAULT NULL,
  `expires_at` DATETIME NOT NULL,
  `revoked_at` DATETIME DEFAULT NULL,
  `last_used_at` DATETIME DEFAULT NULL,
  `created_by` BIGINT UNSIGNED DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_links_token` (`token_hash`),
  KEY `idx_links_tenant` (`tenant_id`, `id`),
  CONSTRAINT `fk_approval_links_brand_id` FOREIGN KEY (`brand_id`) REFERENCES `brands` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Every approval decision, from a member or through an approval link.
CREATE TABLE IF NOT EXISTS `post_reviews` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `post_id` BIGINT UNSIGNED NOT NULL,
  `decision` ENUM('approved','changes_requested') NOT NULL,
  `user_id` BIGINT UNSIGNED DEFAULT NULL,
  `link_id` BIGINT UNSIGNED DEFAULT NULL,
  `reviewer_name` VARCHAR(120) NOT NULL DEFAULT '',
  `comment` VARCHAR(1000) DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_reviews_post` (`post_id`, `id`),
  CONSTRAINT `fk_post_reviews_post_id` FOREIGN KEY (`post_id`) REFERENCES `social_posts` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Media library per brand (files live in Vercel Blob).
CREATE TABLE IF NOT EXISTS `media_assets` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL,
  `brand_id` BIGINT UNSIGNED NOT NULL,
  `kind` ENUM('image','video') NOT NULL,
  `url` VARCHAR(1024) NOT NULL,
  `mime_type` VARCHAR(100) NOT NULL,
  `filename` VARCHAR(200) NOT NULL DEFAULT '',
  `source` ENUM('upload','studio','ai') NOT NULL DEFAULT 'upload',
  `size_bytes` BIGINT NOT NULL DEFAULT 0,
  `created_by` BIGINT UNSIGNED DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_media_brand` (`tenant_id`, `brand_id`, `id`),
  CONSTRAINT `fk_media_assets_brand_id` FOREIGN KEY (`brand_id`) REFERENCES `brands` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Editable Studio documents (layers as JSON).
CREATE TABLE IF NOT EXISTS `studio_designs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL,
  `brand_id` BIGINT UNSIGNED NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `format` VARCHAR(20) NOT NULL,
  `doc` JSON NOT NULL,
  `preview_url` VARCHAR(1024) DEFAULT NULL,
  `revision` INT NOT NULL DEFAULT 1,
  `created_by` BIGINT UNSIGNED DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_designs_brand` (`tenant_id`, `brand_id`, `updated_at`),
  CONSTRAINT `fk_studio_designs_brand_id` FOREIGN KEY (`brand_id`) REFERENCES `brands` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Every AI request: credits charged, provider job and result.
CREATE TABLE IF NOT EXISTS `ai_jobs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL,
  `brand_id` BIGINT UNSIGNED DEFAULT NULL,
  `user_id` BIGINT UNSIGNED DEFAULT NULL,
  `kind` VARCHAR(20) NOT NULL,
  `provider` VARCHAR(20) NOT NULL,
  `endpoint` VARCHAR(120) DEFAULT NULL,
  `status` ENUM('queued','running','succeeded','failed') NOT NULL DEFAULT 'queued',
  `credits` INT NOT NULL DEFAULT 0,
  `credits_extra` INT NOT NULL DEFAULT 0,
  `prompt` TEXT,
  `output` JSON DEFAULT NULL,
  `status_url` VARCHAR(500) DEFAULT NULL,
  `response_url` VARCHAR(500) DEFAULT NULL,
  `error` VARCHAR(500) DEFAULT NULL,
  `locked_until` DATETIME DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `finished_at` DATETIME DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_jobs_tenant` (`tenant_id`, `id`),
  KEY `idx_jobs_open` (`status`, `created_at`),
  CONSTRAINT `fk_ai_jobs_tenant_id` FOREIGN KEY (`tenant_id`) REFERENCES `tenants` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Monthly plans written by AI, turned into drafts on request.
CREATE TABLE IF NOT EXISTS `content_plans` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL,
  `brand_id` BIGINT UNSIGNED NOT NULL,
  `month` CHAR(7) NOT NULL,
  `goal` VARCHAR(500) NOT NULL DEFAULT '',
  `status` ENUM('ready','applied') NOT NULL DEFAULT 'ready',
  `items` JSON NOT NULL,
  `created_by` BIGINT UNSIGNED DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_plans_brand` (`tenant_id`, `brand_id`, `id`),
  CONSTRAINT `fk_content_plans_brand_id` FOREIGN KEY (`brand_id`) REFERENCES `brands` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Daily follower snapshot per account.
CREATE TABLE IF NOT EXISTS `account_insights_daily` (
  `account_id` BIGINT UNSIGNED NOT NULL,
  `day` DATE NOT NULL,
  `followers` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`account_id`, `day`),
  CONSTRAINT `fk_account_insights_daily_account_id` FOREIGN KEY (`account_id`) REFERENCES `social_accounts` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Latest metrics per published target.
CREATE TABLE IF NOT EXISTS `post_insights` (
  `target_id` BIGINT UNSIGNED NOT NULL,
  `reach` INT NOT NULL DEFAULT 0,
  `views` INT NOT NULL DEFAULT 0,
  `interactions` INT NOT NULL DEFAULT 0,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`target_id`),
  CONSTRAINT `fk_post_insights_target_id` FOREIGN KEY (`target_id`) REFERENCES `social_post_targets` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Comments on published posts, in one inbox.
CREATE TABLE IF NOT EXISTS `inbox_comments` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL,
  `brand_id` BIGINT UNSIGNED NOT NULL,
  `target_id` BIGINT UNSIGNED NOT NULL,
  `external_id` VARCHAR(120) NOT NULL,
  `author_name` VARCHAR(255) NOT NULL DEFAULT '',
  `message` TEXT,
  `status` ENUM('open','replied','archived') NOT NULL DEFAULT 'open',
  `reply_text` TEXT,
  `reply_external_id` VARCHAR(120) DEFAULT NULL,
  `replied_by` BIGINT UNSIGNED DEFAULT NULL,
  `commented_at` DATETIME NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_comments_ext` (`target_id`, `external_id`),
  KEY `idx_comments_tenant` (`tenant_id`, `status`, `commented_at`),
  CONSTRAINT `fk_inbox_comments_target_id` FOREIGN KEY (`target_id`) REFERENCES `social_post_targets` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_inbox_comments_brand_id` FOREIGN KEY (`brand_id`) REFERENCES `brands` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Onboarding wizard progress, one per user.
CREATE TABLE IF NOT EXISTS `wizard_drafts` (
  `user_id` BIGINT UNSIGNED NOT NULL,
  `step` VARCHAR(20) NOT NULL,
  `data` JSON NOT NULL,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`),
  CONSTRAINT `fk_wizard_drafts_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Requests for access while signup_mode = waitlist.
CREATE TABLE IF NOT EXISTS `waitlist` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `email` VARCHAR(190) NOT NULL,
  `name` VARCHAR(120) DEFAULT NULL,
  `business_type` VARCHAR(20) DEFAULT NULL,
  `locale` ENUM('en','es') NOT NULL DEFAULT 'en',
  `status` ENUM('waiting','approved','rejected') NOT NULL DEFAULT 'waiting',
  `ip_hash` CHAR(64) DEFAULT NULL,
  `handled_by` BIGINT UNSIGNED DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_waitlist_email` (`email`),
  KEY `idx_waitlist_status` (`status`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- In-app notifications.
CREATE TABLE IF NOT EXISTS `notifications` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `tenant_id` BIGINT UNSIGNED DEFAULT NULL,
  `kind` VARCHAR(40) NOT NULL,
  `data` JSON DEFAULT NULL,
  `link` VARCHAR(255) DEFAULT NULL,
  `read_at` DATETIME DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_notif_user` (`user_id`, `tenant_id`, `id`),
  CONSTRAINT `fk_notifications_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Workspace API tokens for the MCP server (sha256).
CREATE TABLE IF NOT EXISTS `api_tokens` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED NOT NULL,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `name` VARCHAR(80) NOT NULL,
  `prefix` VARCHAR(16) NOT NULL,
  `token_hash` CHAR(64) NOT NULL,
  `last_used_at` DATETIME DEFAULT NULL,
  `revoked_at` DATETIME DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_tokens_hash` (`token_hash`),
  KEY `idx_tokens_tenant` (`tenant_id`),
  CONSTRAINT `fk_api_tokens_tenant_id` FOREIGN KEY (`tenant_id`) REFERENCES `tenants` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_api_tokens_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Who did what.
CREATE TABLE IF NOT EXISTS `audit_log` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED DEFAULT NULL,
  `actor_user_id` BIGINT UNSIGNED DEFAULT NULL,
  `action` VARCHAR(80) NOT NULL,
  `entity` VARCHAR(40) NOT NULL,
  `entity_id` VARCHAR(80) DEFAULT NULL,
  `meta` JSON DEFAULT NULL,
  `ip_hash` VARCHAR(64) DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_audit_tenant` (`tenant_id`, `id`),
  KEY `idx_audit_actor` (`actor_user_id`, `id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Every email sent.
CREATE TABLE IF NOT EXISTS `email_log` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED DEFAULT NULL,
  `to_email` VARCHAR(190) NOT NULL,
  `template` VARCHAR(40) NOT NULL,
  `status` ENUM('sent','failed','dry_run') NOT NULL,
  `provider_id` VARCHAR(120) DEFAULT NULL,
  `error` VARCHAR(500) DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_email_created` (`created_at`, `status`),
  KEY `idx_email_tenant` (`tenant_id`, `id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- One row per one-off notice, so each is sent once.
CREATE TABLE IF NOT EXISTS `email_notices` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `tenant_id` BIGINT UNSIGNED DEFAULT NULL,
  `kind` VARCHAR(40) NOT NULL,
  `ref` VARCHAR(160) NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_notices` (`kind`, `ref`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Ledger maintained by scripts/apply-migrations.sh.
CREATE TABLE IF NOT EXISTS `schema_migrations` (
  `filename` VARCHAR(255) NOT NULL,
  `applied_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`filename`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seeds (safe to re-run: existing values are kept).
INSERT IGNORE INTO `plans` (`plan_key`, `name`, `price_cents`, `currency`, `is_public`, `max_brands`, `max_accounts`, `max_seats`, `max_posts_month`, `monthly_credits`, `sort_order`) VALUES
  ('free', 'Free', 0, 'usd', 1, 1, 2, 2, 15, 10, 1),
  ('pro', 'Pro', 2900, 'usd', 1, 3, 10, 5, 0, 300, 2),
  ('agency', 'Agency', 7900, 'usd', 1, 15, 50, 20, 0, 1000, 3),
  ('enterprise', 'Enterprise', 0, 'usd', 0, 100, 500, 200, 0, 3000, 4);

INSERT IGNORE INTO `system_settings` (`setting_key`, `setting_value`, `description`) VALUES
  ('signup_mode', 'open', 'open = anyone can sign up, waitlist = new people join a waitlist'),
  ('session_days', '30', 'Days a sign-in lasts'),
  ('otp_hourly_limit', '300', 'Codes per hour before new sign-ups pause'),
  ('grace_days', '5', 'Days a paid plan keeps working after a failed renewal'),
  ('app_version', '0', 'Set by the deploy script');

INSERT INTO `users` (`public_id`, `email`, `full_name`, `platform_role`) VALUES
  ('00000000000000000000000001', 'alex@disruptinglabs.com', 'Alex Gomez', 'owner')
  ON DUPLICATE KEY UPDATE `platform_role` = 'owner';
