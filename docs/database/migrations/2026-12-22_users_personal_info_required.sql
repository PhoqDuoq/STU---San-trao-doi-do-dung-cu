-- SĐT, ngày sinh, CCCD, địa chỉ thường trú bắt buộc với mọi tài khoản.
-- Hibernate (ddl-auto=update) không tự đổi NULL thành NOT NULL nên phải chạy tay, một lần.
-- Tài khoản cũ còn trống được điền dữ liệu mẫu (CCCD bắt đầu bằng 000); ô đã có dữ liệu giữ nguyên.
USE stu_identity_db;
CREATE TABLE users_backup_20261222 AS SELECT * FROM users;

UPDATE users SET
    phone = COALESCE(NULLIF(phone, ''), CONCAT('09', LPAD(id, 8, '0'))),
    birth_date = COALESCE(birth_date, '2000-01-01'),
    citizen_id = COALESCE(NULLIF(citizen_id, ''), LPAD(id, 12, '0')),
    permanent_address = COALESCE(NULLIF(permanent_address, ''), 'Dữ liệu mẫu');

ALTER TABLE users
    MODIFY phone VARCHAR(20) NOT NULL,
    MODIFY birth_date DATE NOT NULL,
    MODIFY citizen_id VARCHAR(20) NOT NULL,
    MODIFY permanent_address VARCHAR(500) NOT NULL;
