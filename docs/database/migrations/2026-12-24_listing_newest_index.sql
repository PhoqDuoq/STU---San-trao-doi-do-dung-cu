-- Trang chủ và trang tìm kiếm lấy tin PUBLISHED mới nhất trước: có chỉ mục thì chỉ đọc đúng 12 dòng thay vì quét và sắp xếp cả bảng.
-- Chạy một lần; không đổi dữ liệu.
ALTER TABLE stu_listing_db.listings ADD INDEX idx_listing_newest (status, created_at);
