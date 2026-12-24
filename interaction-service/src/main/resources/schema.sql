-- Chạy mỗi lần khởi động (IF NOT EXISTS nên an toàn): tạo bảng mới trước khi Hibernate validate schema.
-- Giữ khớp với docs/database/stu_interaction_db.sql.
CREATE TABLE IF NOT EXISTS `listing_views` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `listing_id` BIGINT UNSIGNED NOT NULL,
  `category_id` BIGINT UNSIGNED NULL,
  `viewed_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uk_view_user_listing` (`user_id`, `listing_id`),
  INDEX `idx_view_user_time` (`user_id`, `viewed_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `user_searches` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `kind` VARCHAR(10) NOT NULL,
  `label` VARCHAR(120) NOT NULL,
  `query` VARCHAR(500) NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uk_search_user_kind_query` (`user_id`, `kind`, `query`),
  INDEX `idx_search_user_kind_time` (`user_id`, `kind`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Thêm loại tin FILE (tệp đính kèm); chạy lại nhiều lần không đổi gì.
ALTER TABLE `messages` MODIFY `message_type` ENUM('TEXT', 'IMAGE', 'LOCATION', 'FILE') NOT NULL DEFAULT 'TEXT';
