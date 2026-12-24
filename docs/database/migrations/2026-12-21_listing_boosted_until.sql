-- Lưu hạn đẩy tin (gói "Tin ưu tiên" thanh toán qua billing-service).
-- listing-service chạy ddl-auto=validate nên phải chạy file này trước khi khởi động bản mới.
ALTER TABLE stu_listing_db.listings
    ADD COLUMN boosted_until DATETIME(3) NULL AFTER sold_at;
