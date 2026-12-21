Thêm tính năng "Khoảng giá hợp lý" ở trang chi tiết tin. Giá được ước tính từ giá hàng mới lấy qua Serper.dev (Google Shopping).

## Ý tưởng
1. Lấy giá hàng mới của sản phẩm theo tên tin, qua Serper `/shopping`.
2. Lấy trung vị các giá tìm được, gọi là `newPrice`.
3. Khoảng giá hợp lý cho đồ cũ = `newPrice × hệ số theo tình trạng`:
   - NEW: 0.80 – 0.95
   - LIKE_NEW: 0.60 – 0.85
   - USED: 0.35 – 0.65
   - Nếu tin có phần trăm "còn X%", dịch khoảng theo X (ví dụ nhân thêm X/90, rồi kẹp trong 0.2 – 0.95).
4. So giá người bán với khoảng đó. Dưới `fairLow` là "Giá tốt", trong khoảng là "Giá hợp lý", trên `fairHigh` là "Giá hơi cao".

Các hệ số trên là ước lượng ban đầu. Đặt chúng trong một hằng số và ghi chú `// shortcut: hệ số ước lượng tay, chỉnh lại khi có dữ liệu tin SOLD thật`.

## Backend (listing-service)
- Thêm endpoint `GET /api/v1/listings/{id}/price-check`. Endpoint công khai giống trang chi tiết tin.
- Gọi `POST https://google.serper.dev/shopping` với header `X-API-KEY` và body `{"q": <tiêu đề tin>, "gl": "vn", "hl": "vi"}`. Dùng HTTP client mà project đang dùng (RestClient hoặc WebClient), không thêm thư viện.
- API key đọc từ biến môi trường `SERPER_API_KEY` (khai báo trong application.yml dạng `${SERPER_API_KEY:}`). Tuyệt đối không commit key và không gọi Serper từ frontend. Không có key thì endpoint trả `available:false`, không ném lỗi.
- Đọc giá từ chuỗi kiểu "450.000 ₫", "₫450,000" hay "1,2 triệu" và đổi sang số VND. Bỏ kết quả không đọc được. Bỏ giá ngoại lai, tức nằm ngoài khoảng 0.5 – 2 lần trung vị. Cần ít nhất 3 giá hợp lệ, không thì `available:false`.
- Cache kết quả theo (tiêu đề đã chuẩn hóa, categoryId) trong 7 ngày (bảng DB nhỏ hoặc Caffeine nếu project đã có), để tiết kiệm lượt gọi. Gọi Serper lỗi hoặc quá 5 giây thì trả `available:false`.
- Response: `{ available, newPrice, newLow, newHigh, sampleSize, fairLow, fairHigh, verdict: "GOOD"|"FAIR"|"HIGH", sources: [{title, source, price}] (tối đa 3) }`.
- Unit test: hàm đọc giá (ít nhất 5 dạng chuỗi), hàm tính khoảng hợp lý và verdict, trường hợp dưới 3 kết quả.

## Frontend (frontend-rebuild)
- Trong `ListingDetail` (`features/listings/Pages.tsx`), gọi endpoint trên bằng `getData` và `useResource` như các chỗ khác.
- Hiển thị hộp giống `.market` trong `demo/marketplace` (thanh khoảng giá, chấm vị trí giá người bán, nhãn verdict). Đổi tiêu đề thành "Khoảng giá hợp lý". Thêm dòng chú thích: "Ước tính từ giá mua mới khoảng {newPrice} ({sampleSize} kết quả trên Google Shopping)". Nút ⓘ giải thích cách tính.
- `available:false` hoặc đang tải thì ẩn hẳn hộp, không hiện khung trống.
- Chuỗi hiển thị đi qua `t()` và thêm vào `locales/vi.json`.

## Kiểm tra
- `mvn test` cho listing-service, và `npm run typecheck`, `npm test`, `npm run build` cho frontend.
- Chạy thật với key, thử 3 tin: tên rõ ràng (ví dụ "Quạt bàn Senko B1612"), tên mơ hồ, tên rác ("fsdfds"). Tin tên rác phải ẩn hộp.
- Gọi endpoint 2 lần liên tiếp, lần 2 phải lấy từ cache (xem log hoặc đếm lượt gọi Serper).
