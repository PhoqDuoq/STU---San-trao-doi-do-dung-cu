-- Đăng ký và quên mật khẩu dùng mã 6 số thay cho liên kết trong email.
-- Chạy một lần khi identity-service đã tắt, trước khi khởi động bản mới.
USE stu_identity_db;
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

-- Bảng cũ chỉ chứa mã liên kết đặt lại mật khẩu (hết hạn sau 1 giờ), không còn được dùng.
-- Phải xoá vì khoá ngoại tới users sẽ chặn chức năng dọn tài khoản bị khoá vĩnh viễn.
DROP TABLE IF EXISTS `password_reset_tokens`;
