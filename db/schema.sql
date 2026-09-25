-- Lentera multi-tenant schema. Target: MySQL 8.4 LTS (8.0 reached EOL April 2026).
-- Principles: BR-02 (legacy id is the key, canonical URL frozen after publish),
--             BR-04 (one article stored once, shown on many domains via article_tenants).
-- Validated against mysqld 8.4.7; see docs/SCHEMA.md for the column-level contract.

SET NAMES utf8mb4;

CREATE TABLE tenants (
  id            SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code          VARCHAR(32)  NOT NULL,                 -- short key, e.g. 'today'
  hostname      VARCHAR(253) NOT NULL,                 -- canonical host, e.g. 'lenteratoday.com'
  display_name  VARCHAR(120) NOT NULL,
  is_active     BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_tenants_code (code),
  UNIQUE KEY uq_tenants_hostname (hostname)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Extra hostnames that 301 to tenants.hostname (e.g. www.lenteratoday.com answers 200 today).
CREATE TABLE tenant_aliases (
  hostname   VARCHAR(253)      NOT NULL,
  tenant_id  SMALLINT UNSIGNED NOT NULL,
  PRIMARY KEY (hostname),
  CONSTRAINT fk_alias_tenant FOREIGN KEY (tenant_id) REFERENCES tenants (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE tenant_configs (
  tenant_id        SMALLINT UNSIGNED NOT NULL,
  logo_object_key  VARCHAR(512) NULL,
  ga4_measurement_id VARCHAR(32) NULL,
  gtm_container_id VARCHAR(32) NULL,
  ad_slots_config  JSON NULL,                          -- slot id -> {width, height, aspect_ratio, creative}
  updated_at       DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (tenant_id),
  CONSTRAINT fk_cfg_tenant FOREIGN KEY (tenant_id) REFERENCES tenants (id),
  CONSTRAINT chk_ad_slots_json CHECK (ad_slots_config IS NULL OR JSON_TYPE(ad_slots_config) = 'OBJECT')
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE users (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  email          VARCHAR(254) NOT NULL,
  display_name   VARCHAR(120) NOT NULL,
  role           ENUM('admin','redaktur','wartawan','iklan') NOT NULL,
  password_hash  VARCHAR(255) NULL,                    -- scrypt$N$r$p$salt$hash (see apps/web/src/lib/auth/password.ts)
  totp_secret_enc VARBINARY(128) NULL,                 -- AES-256-GCM(iv|tag|ciphertext) of the base32 TOTP secret
  totp_enabled   BOOLEAN NOT NULL DEFAULT FALSE,
  failed_logins  SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  locked_until   DATETIME(3) NULL,
  last_login_at  DATETIME(3) NULL,
  is_active      BOOLEAN NOT NULL DEFAULT TRUE,
  legacy_id      INT UNSIGNED NULL,
  created_at     DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  UNIQUE KEY uq_users_legacy (legacy_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- id = legacy category id, so /category/{id}/{Name} resolves without a mapping table.
CREATE TABLE categories (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name        VARCHAR(120) NOT NULL,
  slug        VARCHAR(160) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,  -- exact legacy casing, e.g. 'Headline'
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Static pages and sections served at /post/{id}/{Name}. Legacy ids come from 8 separate databases,
-- so the same id (e.g. 59 About-Us) can exist on several domains: key is (tenant_id, id).
CREATE TABLE pages (
  tenant_id   SMALLINT UNSIGNED NOT NULL,
  id          INT UNSIGNED NOT NULL,
  title       VARCHAR(255) NOT NULL,
  slug        VARCHAR(160) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  body_html   MEDIUMTEXT NOT NULL,
  PRIMARY KEY (tenant_id, id),
  CONSTRAINT fk_pages_tenant FOREIGN KEY (tenant_id) REFERENCES tenants (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- id = legacy article id (BR-02). After import: ALTER TABLE articles AUTO_INCREMENT = MAX(id)+1.
CREATE TABLE articles (
  id                 BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  primary_tenant_id  SMALLINT UNSIGNED NOT NULL,       -- host used in rel=canonical on every domain
  category_id        INT UNSIGNED NULL,
  author_id          INT UNSIGNED NULL,
  title              VARCHAR(512) NOT NULL,
  slug               VARCHAR(512) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,  -- frozen at first publish
  excerpt            TEXT NULL,
  body_html          MEDIUMTEXT NOT NULL,              -- keeps absolute https://cdn.lentera.co/... links untouched
  cover_object_key   VARCHAR(512) NULL,
  status             ENUM('draft','review','published','unpublished') NOT NULL DEFAULT 'draft',
  published_at       DATETIME(3) NULL,
  updated_at         DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  ai_assisted        BOOLEAN NOT NULL DEFAULT FALSE,   -- disclosure flag, Peraturan Dewan Pers 1/PERATURAN-DP/I/2025
  kind               ENUM('news','reel') NOT NULL DEFAULT 'news',  -- 'reel' is also served at /reels/{id}/{slug}
  video_object_key   VARCHAR(512) NULL,                -- reels: mp4 in media storage
  first_published_at DATETIME(3) NULL,                 -- set once; slug is frozen from this moment (BR-02)
  import_source      ENUM('vendor_dump','admin_export','public_crawl','native') NOT NULL DEFAULT 'native',
  PRIMARY KEY (id),
  KEY ix_articles_published (status, published_at),
  KEY ix_articles_category (category_id, published_at),
  CONSTRAINT fk_articles_tenant   FOREIGN KEY (primary_tenant_id) REFERENCES tenants (id),
  CONSTRAINT fk_articles_category FOREIGN KEY (category_id) REFERENCES categories (id),
  CONSTRAINT fk_articles_author   FOREIGN KEY (author_id) REFERENCES users (id),
  CONSTRAINT chk_published_at CHECK (status <> 'published' OR published_at IS NOT NULL)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Secondary categories. articles.category_id stays the primary one used in breadcrumbs.
CREATE TABLE article_categories (
  article_id   BIGINT UNSIGNED NOT NULL,
  category_id  INT UNSIGNED NOT NULL,
  PRIMARY KEY (article_id, category_id),
  KEY ix_ac_category (category_id),
  CONSTRAINT fk_ac_article  FOREIGN KEY (article_id)  REFERENCES articles (id) ON DELETE CASCADE,
  CONSTRAINT fk_ac_category FOREIGN KEY (category_id) REFERENCES categories (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE tags (
  id    INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name  VARCHAR(120) NOT NULL,
  slug  VARCHAR(160) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_tags_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE article_tags (
  article_id  BIGINT UNSIGNED NOT NULL,
  tag_id      INT UNSIGNED NOT NULL,
  PRIMARY KEY (article_id, tag_id),
  KEY ix_atag_tag (tag_id),
  CONSTRAINT fk_atag_article FOREIGN KEY (article_id) REFERENCES articles (id) ON DELETE CASCADE,
  CONSTRAINT fk_atag_tag     FOREIGN KEY (tag_id)     REFERENCES tags (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- BR-04: one row per (article, domain) replaces the old 8-database "sync" button.
CREATE TABLE article_tenants (
  article_id    BIGINT UNSIGNED   NOT NULL,
  tenant_id     SMALLINT UNSIGNED NOT NULL,
  displayed_at  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (article_id, tenant_id),
  KEY ix_at_tenant (tenant_id, displayed_at),
  CONSTRAINT fk_at_article FOREIGN KEY (article_id) REFERENCES articles (id) ON DELETE CASCADE,
  CONSTRAINT fk_at_tenant  FOREIGN KEY (tenant_id)  REFERENCES tenants (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Object keys mirror the legacy CDN path 1:1, e.g. 'c/newscenter/news/2609/abc.jpg'.
CREATE TABLE media_assets (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  object_key   VARCHAR(512) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  mime_type    VARCHAR(100) NOT NULL,
  byte_size    BIGINT UNSIGNED NULL,
  sha256       BINARY(32) NULL,                        -- integrity check after bucket copy
  md5          BINARY(16) NULL,                        -- equals the R2/S3 ETag of a single-part upload
  uploaded_by  INT UNSIGNED NULL,
  width        SMALLINT UNSIGNED NULL,
  height       SMALLINT UNSIGNED NULL,
  created_at   DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_media_key (object_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Irregular legacy URLs that do not match an id pattern. One hop only (BR-01).
CREATE TABLE legacy_url_lookup (
  tenant_id    SMALLINT UNSIGNED NOT NULL,
  path_sha256  BINARY(32) NOT NULL,                    -- UNHEX(SHA2(legacy_path, 256)); paths can exceed index limits
  legacy_path  VARCHAR(2048) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  target_path  VARCHAR(2048) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  source       ENUM('sitemap','gsc','log','manual') NOT NULL,
  PRIMARY KEY (tenant_id, path_sha256),
  CONSTRAINT fk_lul_tenant FOREIGN KEY (tenant_id) REFERENCES tenants (id),
  CONSTRAINT chk_lul_no_self CHECK (legacy_path <> target_path)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Ad banners that fill the slots described in tenant_configs.ad_slots_config.
-- id keeps the legacy banner id so /main/banner_ref/{id} click links keep working.
CREATE TABLE ad_banners (
  id               INT UNSIGNED NOT NULL AUTO_INCREMENT,
  tenant_id        SMALLINT UNSIGNED NOT NULL,
  slot_code        VARCHAR(40) NOT NULL,              -- key in ad_slots_config, e.g. 'leaderboard'
  title            VARCHAR(160) NOT NULL,
  image_object_key VARCHAR(512) NULL,
  target_url       VARCHAR(2048) NULL,
  starts_at        DATETIME(3) NULL,
  ends_at          DATETIME(3) NULL,
  is_active        BOOLEAN NOT NULL DEFAULT TRUE,
  clicks           BIGINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY ix_banner_slot (tenant_id, slot_code, is_active),
  CONSTRAINT fk_banner_tenant FOREIGN KEY (tenant_id) REFERENCES tenants (id),
  CONSTRAINT chk_banner_window CHECK (starts_at IS NULL OR ends_at IS NULL OR starts_at < ends_at),
  CONSTRAINT chk_banner_url CHECK (target_url IS NULL OR target_url LIKE 'https://%' OR target_url LIKE 'http://%')
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Read counter for "Terpopuler". Kept apart from articles so hot writes do not touch the content row.
CREATE TABLE article_stats (
  article_id  BIGINT UNSIGNED NOT NULL,
  views       BIGINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (article_id),
  KEY ix_stats_views (views),
  CONSTRAINT fk_stats_article FOREIGN KEY (article_id) REFERENCES articles (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Append-only record of who published what where (audit trail for M-03 replacement).
CREATE TABLE publish_log (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  article_id  BIGINT UNSIGNED NOT NULL,
  tenant_id   SMALLINT UNSIGNED NULL,
  user_id     INT UNSIGNED NULL,
  action      ENUM('publish','unpublish','attach_tenant','detach_tenant','edit') NOT NULL,
  at          DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY ix_pl_article (article_id, at),
  CONSTRAINT fk_pl_article FOREIGN KEY (article_id) REFERENCES articles (id),
  CONSTRAINT fk_pl_tenant  FOREIGN KEY (tenant_id)  REFERENCES tenants (id),
  CONSTRAINT fk_pl_user    FOREIGN KEY (user_id)    REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Admin sessions. Only a SHA-256 of the cookie token is stored, so a DB leak does not leak sessions.
CREATE TABLE sessions (
  token_sha256  BINARY(32) NOT NULL,
  user_id       INT UNSIGNED NOT NULL,
  csrf_token    CHAR(43) NOT NULL,                     -- base64url of 32 random bytes
  mfa_passed    BOOLEAN NOT NULL DEFAULT FALSE,
  created_at    DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  last_seen_at  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  expires_at    DATETIME(3) NOT NULL,
  user_agent    VARCHAR(255) NULL,
  PRIMARY KEY (token_sha256),
  KEY ix_sessions_user (user_id),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Idempotency-Key replay store for POST requests (docs/API.md D.1).
CREATE TABLE idempotency_keys (
  user_id       INT UNSIGNED NOT NULL,
  key_sha256    BINARY(32) NOT NULL,
  status_code   SMALLINT UNSIGNED NOT NULL,
  response_json JSON NOT NULL,
  created_at    DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (user_id, key_sha256),
  CONSTRAINT fk_idem_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
