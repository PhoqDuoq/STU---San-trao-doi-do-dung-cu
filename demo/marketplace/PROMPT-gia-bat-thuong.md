Thay quy tắc "giá cao bất thường ≥ 10 triệu" ở trang kiểm duyệt bằng kết quả price-check (Serper) đã có.

## Hiện trạng
- `frontend-rebuild/src/features/moderator/components/ListingModerationTab.tsx` đang gắn cờ "Giá cao bất thường" bằng mốc cứng `Number(price) >= 10000000` (khoảng dòng 77, 115, 254, 257). Bộ lọc `ABNORMAL_PRICE` và key `filterAbnormal` trong `locales/vi.json` cũng ghi "≥ 10 triệu".
- Backend đã có `GET /api/v1/listings/{id}/price-check` (listing-service, `PriceCheckService`), trả `available`, `fairLow`, `fairHigh`, `newPrice`, `verdict` (`GOOD` | `FAIR` | `HIGH`). Kết quả được cache 7 ngày.

## Cần làm
1. Bỏ hẳn mốc 10 triệu ở cả 4 chỗ trên.
2. Tin bị coi là "giá cao bất thường" khi price-check trả `available: true` và `verdict === 'HIGH'`. Nếu `available: false` thì không gắn cờ, và hiện chữ nhỏ "Chưa đủ dữ liệu giá" thay vì đoán.
3. Ở mỗi dòng tin hiện thêm khoảng hợp lý, ví dụ "Hợp lý: 9,5–14 triệu (giá mới ~19 triệu)", để kiểm duyệt viên thấy lý do.
4. Chỉ gọi price-check cho các tin đang hiển thị trên trang hiện tại, không gọi cho toàn bộ danh sách. Gọi song song nhưng giới hạn khoảng 4 request cùng lúc. Lưu kết quả theo `listing.id` trong state của tab để đổi bộ lọc không gọi lại. Bộ lọc `ABNORMAL_PRICE` chỉ lọc trên các tin đã có kết quả.
5. Đổi chữ trong `vi.json`: "Giá cao bất thường (≥ 10 triệu)" thành "Giá cao hơn khoảng hợp lý". Câu lý do "Mức giá quá cao… (> 10 triệu VNĐ)" thành "Giá cao hơn khoảng hợp lý ước tính từ giá mới".
6. Không đổi backend.

## Kiểm tra
- `npm run typecheck`, `npm test`, `npm run build` đều qua. Test nào kiểm mốc 10 triệu thì sửa lại theo verdict (mock API price-check).
- Chạy thật: tin laptop 17 triệu không còn bị gắn cờ chỉ vì giá ≥ 10 triệu. Tin có giá cao hơn `fairHigh` thì bị gắn cờ.
