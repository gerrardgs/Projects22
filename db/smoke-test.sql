-- Run after schema.sql on an empty database. Every statement must succeed; expected-failure
-- cases are wrapped in a procedure that asserts the error code.

INSERT INTO tenants (id, code, hostname, display_name) VALUES
  (1, 'today', 'lenteratoday.com', 'Lentera Today'),
  (2, 'regional1', 'regional1.example', 'Regional 1');
INSERT INTO tenant_aliases VALUES ('www.lenteratoday.com', 1);
INSERT INTO tenant_configs (tenant_id, ad_slots_config) VALUES
  (1, JSON_OBJECT('header', JSON_OBJECT('width', 728, 'height', 90, 'aspect_ratio', '728/90')));
INSERT INTO categories (id, name, slug) VALUES (29, 'Headline', 'Headline');

-- Legacy id preserved verbatim (BR-02).
INSERT INTO articles (id, primary_tenant_id, category_id, title, slug, body_html, status, published_at, import_source)
VALUES (238024, 1, 29, 'Keracunan MBG Wajib ke Pengadilan', 'Keracunan-MBG-Wajib-ke-Pengadilan',
        '<p><img src="https://cdn.lentera.co/c/newscenter/news/2609/x.jpg"></p>', 'published', '2026-09-24 08:00:00', 'vendor_dump');
-- One article, two domains (BR-04).
INSERT INTO article_tenants (article_id, tenant_id) VALUES (238024, 1), (238024, 2);

-- Canonical lookup the router performs for /post/item/238024/{anything}.
SELECT CONCAT('https://', t.hostname, '/post/item/', a.id, '/', a.slug) AS canonical_url
FROM articles a JOIN tenants t ON t.id = a.primary_tenant_id WHERE a.id = 238024;

-- Slug comparison must be case-sensitive (utf8mb4_bin), otherwise a lowercase slug would 200.
SELECT COUNT(*) AS must_be_0 FROM articles WHERE id = 238024 AND slug = 'keracunan-mbg-wajib-ke-pengadilan';

-- Domain listing for tenant 2 comes from the pivot, no data copy.
SELECT COUNT(*) AS must_be_1 FROM article_tenants WHERE tenant_id = 2;

INSERT INTO legacy_url_lookup (tenant_id, path_sha256, legacy_path, target_path, source)
VALUES (1, UNHEX(SHA2('/berita/lama.html', 256)), '/berita/lama.html', '/post/item/238024/Keracunan-MBG-Wajib-ke-Pengadilan', 'gsc');
SELECT target_path FROM legacy_url_lookup WHERE tenant_id = 1 AND path_sha256 = UNHEX(SHA2('/berita/lama.html', 256));

-- New native articles continue above the highest legacy id.
SET @next := (SELECT MAX(id) + 1 FROM articles);
SET @sql := CONCAT('ALTER TABLE articles AUTO_INCREMENT = ', @next);
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;
INSERT INTO articles (primary_tenant_id, title, slug, body_html) VALUES (1, 'Draft baru', 'Draft-baru', '<p></p>');
SELECT id AS must_be_238025 FROM articles WHERE slug = 'Draft-baru';

DELIMITER //
CREATE PROCEDURE expect_error(IN stmt TEXT, IN label VARCHAR(80))
BEGIN
  DECLARE failed BOOLEAN DEFAULT FALSE;
  DECLARE CONTINUE HANDLER FOR SQLEXCEPTION SET failed = TRUE;
  SET @q := stmt;
  PREPARE p FROM @q; EXECUTE p; DEALLOCATE PREPARE p;
  IF NOT failed THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'constraint did not fire';
  END IF;
  SELECT CONCAT('OK rejected: ', label) AS result;
END//
DELIMITER ;

CALL expect_error("INSERT INTO articles (primary_tenant_id, title, slug, body_html, status) VALUES (1,'x','x','x','published')", 'published without published_at');
CALL expect_error("INSERT INTO tenant_configs (tenant_id, ad_slots_config) VALUES (2, JSON_ARRAY(1))", 'ad_slots_config not an object');
CALL expect_error("INSERT INTO legacy_url_lookup VALUES (1, UNHEX(SHA2('/a',256)), '/a', '/a', 'manual')", 'self redirect');
CALL expect_error("INSERT INTO article_tenants (article_id, tenant_id) VALUES (238024, 99)", 'unknown tenant');
CALL expect_error("INSERT INTO article_tenants (article_id, tenant_id) VALUES (238024, 1)", 'duplicate display row');
CALL expect_error("INSERT INTO ad_banners (tenant_id, slot_code, title, target_url) VALUES (1, 'leaderboard', 'x', 'javascript:alert(1)')", 'banner target not http(s)');
CALL expect_error("INSERT INTO ad_banners (tenant_id, slot_code, title, starts_at, ends_at) VALUES (1, 'leaderboard', 'x', '2026-10-02', '2026-10-01')", 'banner window reversed');
CALL expect_error("INSERT INTO article_tags (article_id, tag_id) VALUES (238024, 999)", 'unknown tag');

-- Legacy banner id is preserved so /main/banner_ref/76 keeps resolving.
INSERT INTO ad_banners (id, tenant_id, slot_code, title, target_url) VALUES (76, 1, 'leaderboard', 'Contoh', 'https://contoh.invalid/');
UPDATE ad_banners SET clicks = clicks + 1 WHERE id = 76;
SELECT clicks AS must_be_1 FROM ad_banners WHERE id = 76;

DROP PROCEDURE expect_error;
