-- =============================================================================
-- Database 3: stu_interaction_db
-- Owning Service: interaction-service (Port 8083)
-- Purpose: Social features, favorite saved listings, Q&A comments, and peer chat.
-- Architectural Invariant: Strict microservice isolation.
--   - user_id, reviewer_id, reviewee_id, sender_id, buyer_id, seller_id are scalar references to Identity Service.
--   - listing_id is a scalar reference to Listing Service.
--   - transaction_id is a scalar reference to Transaction Service.
--   - NO cross-database foreign keys.
-- =============================================================================

CREATE DATABASE IF NOT EXISTS `stu_interaction_db`
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE `stu_interaction_db`;

-- Table 1: favorites (Saved items)
CREATE TABLE IF NOT EXISTS `favorites` (
    `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `user_id` BIGINT UNSIGNED NOT NULL COMMENT 'Logical reference to Identity Service',
    `listing_id` BIGINT UNSIGNED NOT NULL COMMENT 'Logical reference to Listing Service',
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY `uk_user_listing` (`user_id`, `listing_id`),
    INDEX `idx_favorites_listing` (`listing_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table 2: comments (Public Q&A on listings)
CREATE TABLE IF NOT EXISTS `comments` (
    `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `listing_id` BIGINT UNSIGNED NOT NULL COMMENT 'Logical reference to Listing Service',
    `user_id` BIGINT UNSIGNED NOT NULL COMMENT 'Logical reference to Identity Service',
    `parent_id` BIGINT UNSIGNED NULL COMMENT 'Self-reference for nested discussion replies',
    `content` TEXT NOT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT `fk_comments_parent` FOREIGN KEY (`parent_id`) REFERENCES `comments` (`id`) ON DELETE CASCADE,
    INDEX `idx_comments_listing` (`listing_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table 3: reviews (đánh giá sau giao dịch; một giao dịch = một cuộc trò chuyện đã hoàn tất)
-- Bản cũ trỏ tới transaction_id không còn dùng nên được xoá và tạo lại.
DROP TABLE IF EXISTS `reviews`;
CREATE TABLE `reviews` (
    `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `reviewer_id` BIGINT UNSIGNED NOT NULL COMMENT 'Logical reference to Identity Service',
    `reviewee_id` BIGINT UNSIGNED NOT NULL COMMENT 'Logical reference to Identity Service',
    `conversation_id` BIGINT UNSIGNED NOT NULL COMMENT 'conversations.id đã hoàn tất (completed_at)',
    `rating` INT NOT NULL COMMENT 'Rating scale 1 to 5 stars',
    `comment` TEXT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY `uk_reviewer_conversation` (`reviewer_id`, `conversation_id`),
    INDEX `idx_reviews_reviewee` (`reviewee_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table 4: conversations (1-on-1 direct chat threads)
CREATE TABLE IF NOT EXISTS `conversations` (
    `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `listing_id` BIGINT UNSIGNED NOT NULL COMMENT 'Logical reference to Listing Service',
    `buyer_id` BIGINT UNSIGNED NOT NULL COMMENT 'Logical reference to Identity Service',
    `seller_id` BIGINT UNSIGNED NOT NULL COMMENT 'Logical reference to Identity Service',
    `last_message_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY `uk_conversation_participants` (`listing_id`, `buyer_id`, `seller_id`),
    INDEX `idx_conversation_buyer` (`buyer_id`),
    INDEX `idx_conversation_seller` (`seller_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- Người bán xác nhận "đã bán cho người này" (PATCH /conversations/{id}/complete).
-- Chạy một lần trên DB đang có; MySQL 8 không có ADD COLUMN IF NOT EXISTS nên chạy lại sẽ báo cột đã tồn tại.
ALTER TABLE `conversations` ADD COLUMN `completed_at` DATETIME NULL;

-- Table 5: messages (Chat messages)
CREATE TABLE IF NOT EXISTS `messages` (
    `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `conversation_id` BIGINT UNSIGNED NOT NULL,
    `sender_id` BIGINT UNSIGNED NOT NULL COMMENT 'Logical reference to Identity Service',
    `message_type` ENUM('TEXT', 'IMAGE', 'LOCATION', 'FILE') NOT NULL DEFAULT 'TEXT',
    `content` TEXT NOT NULL,
    `is_read` BOOLEAN NOT NULL DEFAULT FALSE,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_messages_conversation` FOREIGN KEY (`conversation_id`) REFERENCES `conversations` (`id`) ON DELETE CASCADE,
    INDEX `idx_messages_conversation_date` (`conversation_id`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table 6: listing_views (lịch sử xem tin theo tài khoản, tối đa 30 dòng/người)
CREATE TABLE IF NOT EXISTS `listing_views` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `listing_id` BIGINT UNSIGNED NOT NULL,
  `category_id` BIGINT UNSIGNED NULL,
  `viewed_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uk_view_user_listing` (`user_id`, `listing_id`),
  INDEX `idx_view_user_time` (`user_id`, `viewed_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table 7: user_searches (RECENT tối đa 5, SAVED tối đa 10 mỗi người)
CREATE TABLE IF NOT EXISTS `user_searches` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `kind` VARCHAR(10) NOT NULL COMMENT 'RECENT hoặc SAVED',
  `label` VARCHAR(120) NOT NULL,
  `query` VARCHAR(500) NOT NULL COMMENT 'chuỗi query của /listings, vd keyword=laptop&categoryId=3',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uk_search_user_kind_query` (`user_id`, `kind`, `query`),
  INDEX `idx_search_user_kind_time` (`user_id`, `kind`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
