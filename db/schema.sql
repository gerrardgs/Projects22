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
  tagline       VARCHAR(160) NOT NULL DEFAULT '',     -- shown in <title> and footer; live: 'Terkini, Berimbang, dan Terpercaya'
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
  ad_slots_config  JSON NULL,                          -- placement code (apps/web/src/lib/ads.ts) -> {width, height}; absent = not shown
  ads_txt          TEXT NULL,                          -- served at /ads.txt on this domain only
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
  tenant_id      SMALLINT UNSIGNED NULL,               -- ad staff of one domain (cabang); NULL = every domain
  created_at     DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  UNIQUE KEY uq_users_legacy (legacy_id),
  CONSTRAINT fk_users_tenant FOREIGN KEY (tenant_id) REFERENCES tenants (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- id = legacy category id, so /category/{id}/{Name} resolves without a mapping table.
-- Legacy source: jw_blog_category (docs/VENDOR-DUMP-AUDIT.md). Columns after slug keep every
-- legacy field that drives navigation, so the menu tree and section order match the old site.
CREATE TABLE categories (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name        VARCHAR(120) NOT NULL,
  slug        VARCHAR(160) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,  -- exact legacy casing, e.g. 'Headline'
  parent_id   INT UNSIGNED NULL,                        -- bloc_parent_id; NULL = top level (e.g. 9 Pemerintahan under 18 Aktual)
  kind        ENUM('news','page','gallery','updates','testimonial','shout') NOT NULL DEFAULT 'news',  -- bloc_type 1,2,4,5,6,7
  menu_order  TINYINT UNSIGNED NOT NULL DEFAULT 0,      -- bloc_shortcut (0 = not in menu)
  color       CHAR(7) NULL,                             -- '#2a3d4e' carried in the legacy title as 'Name|#2a3d4e'
  image_url   VARCHAR(512) NULL,                        -- bloc_image with <jw:...> tokens resolved
  description TEXT NULL,                                -- bloc_content
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,            -- bloc_status 2 = active, 1 = hidden
  PRIMARY KEY (id),
  KEY ix_categories_parent (parent_id),
  CONSTRAINT fk_categories_parent FOREIGN KEY (parent_id) REFERENCES categories (id)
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
  -- Legacy fields from jw_blog that the old site uses (docs/VENDOR-DUMP-AUDIT.md section 3).
  is_featured        BOOLEAN NOT NULL DEFAULT FALSE,   -- blog_featured
  attachment_url     VARCHAR(512) NULL,                -- blog_url: e-paper PDF or video file, tokens resolved
  meta_title         VARCHAR(255) NULL,
  meta_description   VARCHAR(512) NULL,
  meta_keyword       VARCHAR(255) NULL,
  legacy_shift_id    BIGINT UNSIGNED NULL,             -- blog_shift_id: id of the News Center copy the row was synced from
  legacy_author_id   INT UNSIGNED NULL,                -- blog cby until jw users are imported into users.legacy_id
  legacy_extra       JSON NULL,                        -- remaining jw_blog columns, kept verbatim for audit
  PRIMARY KEY (id),
  KEY ix_articles_published (status, published_at),
  KEY ix_articles_category (category_id, published_at),
  KEY ix_articles_featured (is_featured, published_at),
  KEY ix_articles_kind (status, kind, published_at),       -- reels rail: avoids a full scan when few reels exist
  KEY ix_articles_shift (legacy_shift_id),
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
  UNIQUE KEY uq_media_key (object_key),
  KEY ix_media_sha256 (sha256)                         -- one central file per image: uploads reuse an existing key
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
  slot_code        VARCHAR(40) NOT NULL,              -- key in ad_slots_config, e.g. 'home-top'
  title            VARCHAR(160) NOT NULL,
  kind             ENUM('image','adsense') NOT NULL DEFAULT 'image',
  adsense_client   VARCHAR(32) NULL,                  -- ca-pub-...; no ad HTML or script is ever stored
  adsense_slot     VARCHAR(16) NULL,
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
  CONSTRAINT chk_banner_url CHECK (target_url IS NULL OR target_url LIKE 'https://%' OR target_url LIKE 'http://%'),
  CONSTRAINT chk_banner_adsense CHECK (kind <> 'adsense' OR (adsense_client REGEXP '^ca-pub-[0-9]{10,20}$' AND adsense_slot REGEXP '^[0-9]{6,16}$'))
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
