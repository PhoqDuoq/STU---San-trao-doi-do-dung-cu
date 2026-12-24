-- 2 procedure + 1 function mà interaction-, identity- và listing-service gọi tới.
-- Chạy trước khi khởi động bản mới (cả máy mới cài lẫn DB đang chạy); chạy lại nhiều lần không sao, không đụng dữ liệu.
-- Thời gian luôn do Java truyền vào (p_now): Java lưu giờ UTC nên NOW() lệch 7 tiếng. Gọi tay thì truyền UTC_TIMESTAMP(6).
SET NAMES utf8mb4;

-- Ghi một lượt xem tin rồi chỉ giữ lại p_keep tin xem gần nhất của người đó.
USE stu_interaction_db;
DROP PROCEDURE IF EXISTS sp_record_view;
DELIMITER //
CREATE PROCEDURE sp_record_view(
    IN p_user_id BIGINT UNSIGNED,
    IN p_listing_id BIGINT UNSIGNED,
    IN p_category_id BIGINT UNSIGNED,
    IN p_now DATETIME(6),
    IN p_keep INT
)
MODIFIES SQL DATA
BEGIN
    DECLARE v_lock VARCHAR(64) DEFAULT CONCAT('listing_views:', p_user_id);
    DECLARE v_got INT;
    -- Có lỗi thì nhả khoá rồi ném lại lỗi; không nhả thì kết nối trong pool giữ khoá mãi.
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        DO RELEASE_LOCK(v_lock);
        RESIGNAL;
    END;

    -- Các lượt ghi của cùng một người (mở nhiều tab) phải xếp hàng, nếu không sẽ deadlock lúc xoá dòng thừa.
    SET v_got = GET_LOCK(v_lock, 5);

    INSERT INTO listing_views (user_id, listing_id, category_id, viewed_at)
    VALUES (p_user_id, p_listing_id, p_category_id, p_now)
    ON DUPLICATE KEY UPDATE category_id = p_category_id, viewed_at = p_now;

    DELETE v FROM listing_views v
    JOIN (
        SELECT id FROM listing_views
        WHERE user_id = p_user_id
        ORDER BY viewed_at DESC, id DESC
        LIMIT 18446744073709551615 OFFSET p_keep
    ) AS excess ON excess.id = v.id;

    DO RELEASE_LOCK(v_lock);
END //
DELIMITER ;

-- Mở các tài khoản khoá tạm đã hết hạn, ghi nhật ký từng tài khoản, trả về số tài khoản vừa mở.
-- Khoá vĩnh viễn và khoá không thời hạn có locked_until NULL nên không khớp.
-- Không tự COMMIT: Java gọi trong @Transactional. Chạy tay thì bọc trong START TRANSACTION ... COMMIT.
USE stu_identity_db;
DROP PROCEDURE IF EXISTS sp_release_expired_locks;
DELIMITER //
CREATE PROCEDURE sp_release_expired_locks(IN p_now DATETIME(6))
MODIFIES SQL DATA
BEGIN
    DECLARE v_released INT DEFAULT 0;

    -- Đọc thường trước: phần lớn các phút không có ai hết hạn, khỏi khoá dòng nào.
    IF EXISTS (SELECT 1 FROM users WHERE account_status = 'LOCKED' AND locked_until <= p_now) THEN
        -- Giữ các dòng này tới khi commit để quản trị viên không sửa xen giữa lúc ghi nhật ký và mở khoá.
        SELECT COUNT(*) INTO v_released FROM users
        WHERE account_status = 'LOCKED' AND locked_until <= p_now FOR UPDATE;

        INSERT INTO account_audit_logs
            (actor_email, actor_role, target_user_id, target_email, target_role, action_type, details, created_at)
        SELECT 'Hệ thống', 'SYSTEM', u.id, u.email,
               COALESCE((SELECT GROUP_CONCAT(r.code ORDER BY r.code)
                         FROM user_roles ur JOIN roles r ON r.id = ur.role_id
                         WHERE ur.user_id = u.id), ''),
               'LOCK_EXPIRED',
               CONCAT('Hết thời hạn khoá tạm, hệ thống tự mở khoá tài khoản ', u.full_name),
               p_now
        FROM users u
        WHERE u.account_status = 'LOCKED' AND u.locked_until <= p_now;

        UPDATE users SET account_status = 'ACTIVE', locked_until = NULL, updated_at = p_now
        WHERE account_status = 'LOCKED' AND locked_until <= p_now;
    END IF;

    SELECT v_released AS released;
END //
DELIMITER ;

-- Danh mục gốc của một danh mục; danh mục gốc trả về chính nó.
USE stu_listing_db;
DROP FUNCTION IF EXISTS fn_root_category;
DELIMITER //
CREATE FUNCTION fn_root_category(p_category_id BIGINT UNSIGNED) RETURNS BIGINT
READS SQL DATA
BEGIN
    DECLARE v_id BIGINT UNSIGNED DEFAULT p_category_id;
    DECLARE v_parent BIGINT UNSIGNED;
    DECLARE v_depth INT DEFAULT 0;

    SET v_parent = (SELECT parent_id FROM categories WHERE id = v_id);
    -- Dừng ở 20 cấp: hai danh mục lỡ đặt làm cha của nhau thì không lặp vô hạn.
    WHILE v_parent IS NOT NULL AND v_depth < 20 DO
        SET v_id = v_parent, v_depth = v_depth + 1;
        SET v_parent = (SELECT parent_id FROM categories WHERE id = v_id);
    END WHILE;
    RETURN v_id;
END //
DELIMITER ;
