-- =============================================================================
-- Database 1: stu_identity_db
-- Owning Service: identity-service (Port 8081)
-- Purpose: User authentication, student verification, RBAC, and refresh tokens.
-- Architectural Invariant: Strict microservice isolation. No cross-database FKs.
-- =============================================================================

CREATE DATABASE IF NOT EXISTS `stu_identity_db`
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE `stu_identity_db`;

-- Table 1: users
CREATE TABLE IF NOT EXISTS `users` (
    `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `student_id` VARCHAR(20) UNIQUE NULL COMMENT 'STU Student code, e.g., DH52001234',
    `email` VARCHAR(100) NOT NULL UNIQUE,
    `password_hash` VARCHAR(255) NOT NULL,
    `full_name` VARCHAR(100) NOT NULL,
    `phone_number` VARCHAR(15) NULL,
    `avatar_url` VARCHAR(500) NULL COMMENT 'Chỉ nhận /api/v1/users/avatars/<uuid>.<ext> do identity-service lưu',
    `faculty` VARCHAR(100) NULL,
    `bio` VARCHAR(500) NULL COMMENT 'Tối đa 60 từ',
    `show_phone` BOOLEAN NOT NULL DEFAULT FALSE COMMENT 'Cho người khác thấy số điện thoại trên hồ sơ công khai',
    `handle` VARCHAR(30) NULL UNIQUE COMMENT 'Tên gợi nhớ, đổi lại được sau 60 ngày',
    `handle_changed_at` DATETIME NULL,
    `deactivated_at` DATETIME NULL COMMENT 'Chủ tài khoản tự ngừng hoạt động (account_status = DELETED); dữ liệu giữ nguyên',
    `ui_prefs` VARCHAR(2000) NULL COMMENT 'Tuỳ biến giao diện (JSON) theo trang: {"admin": {...}, "moderator": {...}}',
    `permanently_locked_at` DATETIME NULL COMMENT 'Thời điểm bị khoá vĩnh viễn; dọn dẹp chỉ xoá tài khoản có giá trị này',
    `locked_until` DATETIME NULL COMMENT 'Khoá tạm: quá thời điểm này hệ thống tự mở khoá; NULL = không tự mở',
    `role` ENUM('STUDENT', 'MODERATOR', 'ADMIN') NOT NULL DEFAULT 'STUDENT',
    `status` ENUM('PENDING_VERIFICATION', 'ACTIVE', 'SUSPENDED', 'BANNED') NOT NULL DEFAULT 'PENDING_VERIFICATION',
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX `idx_users_role` (`role`),
    INDEX `idx_users_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table 2: user_verifications (STU Student card verification)
CREATE TABLE IF NOT EXISTS `user_verifications` (
    `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `user_id` BIGINT UNSIGNED NOT NULL,
    `student_card_image_url` VARCHAR(255) NOT NULL,
    `status` ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
    `rejection_reason` VARCHAR(255) NULL,
    `verified_by` BIGINT UNSIGNED NULL COMMENT 'Scalar reference to admin user id',
    `verified_at` TIMESTAMP NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_verification_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
    INDEX `idx_verification_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table 3: refresh_tokens
CREATE TABLE IF NOT EXISTS `refresh_tokens` (
    `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `user_id` BIGINT UNSIGNED NOT NULL,
    `token_hash` VARCHAR(255) NOT NULL UNIQUE,
    `expires_at` TIMESTAMP NOT NULL,
    `revoked` BOOLEAN NOT NULL DEFAULT FALSE,
    `session_id` CHAR(36) NULL COMMENT 'Sinh khi đăng nhập, giữ nguyên qua các lần xoay token: một phiên = một thiết bị',
    `user_agent` VARCHAR(255) NULL,
    `device_name` VARCHAR(100) NULL,
    `ip_address` VARCHAR(50) NULL,
    `last_used_at` DATETIME NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_refresh_token_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
    INDEX `idx_token_expires` (`expires_at`, `revoked`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table 4: email_otps (mã 6 số cho đăng ký và quên mật khẩu, mỗi email một dòng cho mỗi mục đích)
CREATE TABLE IF NOT EXISTS `email_otps` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `email` VARCHAR(100) NOT NULL,
    `purpose` VARCHAR(20) NOT NULL COMMENT 'SIGNUP | RESET_PASSWORD',
    `code_hash` CHAR(64) NOT NULL COMMENT 'HMAC-SHA256, không lưu mã gốc',
    `attempts` INT NOT NULL COMMENT 'Số lần đã nhập, tối đa 5',
    `expires_at` DATETIME(6) NOT NULL,
    `sent_at` DATETIME(6) NOT NULL,
    `send_count` INT NOT NULL COMMENT 'Số mã đã gửi trong khung 1 giờ, tối đa 5',
    `window_started_at` DATETIME(6) NOT NULL,
    UNIQUE KEY `uk_email_otps_email_purpose` (`email`, `purpose`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- Nâng cấp DB đang chạy: Cài đặt tài khoản (hồ sơ, ảnh đại diện, phiên đăng nhập, ngừng hoạt động).
-- ddl-auto: update tự thêm cột khi khởi động; khối này dùng khi tạo bảng bằng tay. Chạy một lần.
-- =============================================================================
ALTER TABLE `users`
    MODIFY COLUMN `avatar_url` VARCHAR(500) NULL,
    ADD COLUMN `faculty` VARCHAR(100) NULL,
    ADD COLUMN `bio` VARCHAR(500) NULL,
    ADD COLUMN `show_phone` BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN `handle` VARCHAR(30) NULL UNIQUE,
    ADD COLUMN `handle_changed_at` DATETIME NULL,
    ADD COLUMN `deactivated_at` DATETIME NULL,
    ADD COLUMN `ui_prefs` VARCHAR(2000) NULL;

ALTER TABLE `refresh_tokens`
    ADD COLUMN `session_id` CHAR(36) NULL,
    ADD COLUMN `user_agent` VARCHAR(255) NULL,
    ADD COLUMN `device_name` VARCHAR(100) NULL,
    ADD COLUMN `ip_address` VARCHAR(50) NULL,
    ADD COLUMN `last_used_at` DATETIME NULL;

-- Một dòng (id = 1): quản trị viên bật/tắt tự động xoá tin ẩn và tài khoản bị khoá vĩnh viễn quá 30 ngày
CREATE TABLE IF NOT EXISTS `cleanup_settings` (
    `id` BIGINT PRIMARY KEY,
    `auto_enabled` BOOLEAN NOT NULL DEFAULT FALSE,
    `auto_cron` VARCHAR(50) NULL COMMENT 'Lịch dọn dạng cron của Spring, giờ Việt Nam; trống là 02:00 hằng ngày',
    `last_auto_at` DATETIME NULL COMMENT 'Mốc để tính lần dọn kế tiếp'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- Nâng cấp DB đang chạy: khoá tạm tự hết hạn. Chạy một lần.
-- =============================================================================
ALTER TABLE `users`
    ADD COLUMN `locked_until` DATETIME NULL COMMENT 'Khoá tạm: quá thời điểm này hệ thống tự mở khoá; NULL = không tự mở';
