Làm lại trang chi tiết tin cho giống bản demo, và thêm tính năng "Khoảng giá hợp lý" dựa trên giá hàng mới qua Serper.dev.

Làm PHẦN B (backend) trước, rồi PHẦN A (giao diện) dùng kết quả của B. Hỏi tôi nếu có chỗ nào trong code thực tế khác với mô tả.

# PHẦN A. Giao diện trang chi tiết

### Tham chiếu
- Demo: mở `demo/marketplace/index.html#detail?id=4`. Phần HTML là `<section id="v-detail">` trong `demo/marketplace/index.html`, CSS là các class `.detail-*`, `.gallery*`, `.market`, `.mk-*`, `.seller*`, `.ask*` trong `demo/marketplace/styles.css`, logic là `renderDetail` và `renderMarket` trong `demo/marketplace/app.js`.
- App thật: `ListingDetail` trong `frontend-rebuild/src/features/listings/Pages.tsx`, CSS trong `features/listings/r2.css`. Dữ liệu lấy từ `GET /api/v1/listings/:id` (kiểu `Listing` trong `shared/api.ts`).

### Bố cục cần đạt (như demo)
1. Breadcrumb: Trang chủ / <Danh mục> / <Tên tin>. Bỏ mục "Khám phá".
2. Một thẻ trắng chia 2 cột:
   - Trái: ảnh chính nền sáng (không dùng nền đen), bo 12px, ảnh `object-fit: contain`. Có nút ‹ › tròn ở hai bên, nhãn "1/5" ở góc dưới phải. Dải ảnh nhỏ bên dưới, ảnh đang chọn có viền `--brand-deep`. Giữ tính năng bấm để phóng to và dùng phím ← → để chuyển ảnh.
   - Phải, theo thứ tự: tiêu đề và nút "Lưu" (viền, icon tim) cùng một hàng; dòng "Tình trạng · còn X%"; giá chữ to màu `--price`; hộp "Khoảng giá hợp lý" (PHẦN B); "Đăng X giờ trước" (thời gian tương đối); nút lớn "Chat với người bán" màu `--brand`; khối người bán (avatar chữ cái đầu, tên, trạng thái hoạt động, số đã bán, điểm đánh giá, nút "Xem trang" dẫn tới `/sellers/:sellerId`); ô "Nhắn hỏi người bán..." có nút Gửi và 4 câu hỏi nhanh dạng chip.
3. Bên dưới là thẻ "Mô tả chi tiết", rồi "Thông số", nút "Báo cáo tin", và "Tin tương tự" như demo. Khung "Chú ý an toàn" chuyển thành một dòng nhỏ dưới nút chat hoặc đặt cuối trang. Không để nó thành cột riêng.
4. Bỏ "Tin #23", "Đang hiển thị" và "Xem tin nhắn của tôi" khỏi khu vực chính. Nếu người xem là chủ tin thì thay nút chat bằng "Sửa tin" và "Quản lý tin".
5. Không hiển thị địa chỉ hay vị trí ở bất cứ đâu.

### Dữ liệu cho các khối
- Hộp "Khoảng giá thị trường": đổi tên thành "Khoảng giá hợp lý" và lấy dữ liệu từ endpoint `price-check` ở PHẦN B.
- Điểm đánh giá: dùng endpoint có sẵn `GET /api/v1/reviews/user/{sellerId}/summary` (interaction-service, trả `averageRating`, `totalReviews`). Chưa có đánh giá nào thì hiện "Chưa có đánh giá".
- Số món đã bán: thêm vào listing-service một endpoint nhỏ đếm số tin `SOLD` theo `sellerId` (hoặc thêm trường vào API hồ sơ người bán nếu đã có). Bỏ hẳn "tỉ lệ phản hồi".
- Ô nhắn hỏi và chip câu hỏi nhanh: dùng API chat sẵn có trong `features/chat/api.ts` để tạo hoặc mở hội thoại với người bán rồi gửi tin. Nếu không gửi thẳng được thì chuyển sang `/chat/:id` và điền sẵn nội dung. Chip bấm vào sẽ điền chữ vào ô, không gửi ngay. Chưa đăng nhập thì chuyển sang `/login`.

### Ràng buộc
- Frontend chỉ sửa `Pages.tsx` (phần ListingDetail), CSS của trang này và file api/type cần thiết. Không đổi route hay API cũ, chỉ thêm API mới như mô tả. Dùng lucide-react cho icon. Không thêm dependency.
- Chuỗi hiển thị đi qua `t()` và thêm key vào `locales/vi.json`.
- Giữ accessibility: aria-label cho nút icon, alt cho ảnh, focus ring, thao tác được bằng bàn phím.

### Kiểm tra
- `npm run typecheck`, `npm test`, `npm run build` đều qua.
- Mở song song demo `#detail?id=4` và app `/listings/<id có nhiều ảnh>` ở 1920px, 1366px và 390px. Chụp màn hình và liệt kê chỗ còn khác.
- Thử thêm tin không có ảnh, tin 1 ảnh, và xem tin của chính mình.


# PHẦN B. Khoảng giá hợp lý (Serper.dev)

### Ý tưởng
1. Lấy giá hàng mới của sản phẩm theo tên tin, qua Serper `/shopping`.
2. Lấy trung vị các giá tìm được, gọi là `newPrice`.
3. Khoảng giá hợp lý cho đồ cũ = `newPrice × hệ số theo tình trạng`:
   - NEW: 0.80 – 0.95
   - LIKE_NEW: 0.60 – 0.85
   - USED: 0.35 – 0.65
   - Nếu tin có phần trăm "còn X%", dịch khoảng theo X (ví dụ nhân thêm X/90, rồi kẹp trong 0.2 – 0.95).
4. So giá người bán với khoảng đó. Dưới `fairLow` là "Giá tốt", trong khoảng là "Giá hợp lý", trên `fairHigh` là "Giá hơi cao".

Các hệ số trên là ước lượng ban đầu. Đặt chúng trong một hằng số và ghi chú `// shortcut: hệ số ước lượng tay, chỉnh lại khi có dữ liệu tin SOLD thật`.

### Backend (listing-service)
- Thêm endpoint `GET /api/v1/listings/{id}/price-check`. Endpoint công khai giống trang chi tiết tin.
- Gọi `POST https://google.serper.dev/shopping` với header `X-API-KEY` và body `{"q": <tiêu đề tin>, "gl": "vn", "hl": "vi"}`. Dùng HTTP client mà project đang dùng (RestClient hoặc WebClient), không thêm thư viện.
- API key đọc từ biến môi trường `SERPER_API_KEY` (khai báo trong application.yml dạng `${SERPER_API_KEY:}`). Key ĐÃ có trong file `.env` ở thư mục gốc (đã gitignore), được `scripts/service_manager.py` nạp khi chạy backend. Không đọc hay in nội dung `.env`; nếu service chạy kiểu khác không nạp `.env` thì nói lại cho tôi. Tuyệt đối không commit key và không gọi Serper từ frontend. Không có key thì endpoint trả `available:false`, không ném lỗi.
- Đọc giá từ chuỗi kiểu "450.000 ₫", "₫450,000" hay "1,2 triệu" và đổi sang số VND. Bỏ kết quả không đọc được. Bỏ giá ngoại lai, tức nằm ngoài khoảng 0.5 – 2 lần trung vị. Cần ít nhất 3 giá hợp lệ, không thì `available:false`.
- Cache kết quả theo (tiêu đề đã chuẩn hóa, categoryId) trong 7 ngày (bảng DB nhỏ hoặc Caffeine nếu project đã có), để tiết kiệm lượt gọi. Gọi Serper lỗi hoặc quá 5 giây thì trả `available:false`.
- Response: `{ available, newPrice, newLow, newHigh, sampleSize, fairLow, fairHigh, verdict: "GOOD"|"FAIR"|"HIGH", sources: [{title, source, price}] (tối đa 3) }`.
- Unit test: hàm đọc giá (ít nhất 5 dạng chuỗi), hàm tính khoảng hợp lý và verdict, trường hợp dưới 3 kết quả.

### Frontend (frontend-rebuild)
- Hộp này nằm trong bố cục trang chi tiết ở PHẦN A (ngay dưới giá). Gọi endpoint bằng `getData` và `useResource` như các chỗ khác.
- Hiển thị hộp giống `.market` trong `demo/marketplace` (thanh khoảng giá, chấm vị trí giá người bán, nhãn verdict). Đổi tiêu đề thành "Khoảng giá hợp lý". Thêm dòng chú thích: "Ước tính từ giá mua mới khoảng {newPrice} ({sampleSize} kết quả trên Google Shopping)". Nút ⓘ giải thích cách tính.
- `available:false` hoặc đang tải thì ẩn hẳn hộp, không hiện khung trống.
- Chuỗi hiển thị đi qua `t()` và thêm vào `locales/vi.json`.

### Kiểm tra phần B
- `mvn test` cho listing-service, và `npm run typecheck`, `npm test`, `npm run build` cho frontend.
- Chạy thật với key, thử 3 tin: tên rõ ràng (ví dụ "Quạt bàn Senko B1612"), tên mơ hồ, tên rác ("fsdfds"). Tin tên rác phải ẩn hộp.
- Gọi endpoint 2 lần liên tiếp, lần 2 phải lấy từ cache (xem log hoặc đếm lượt gọi Serper).


# Báo lại khi xong
- Danh sách file đã sửa hoặc thêm, ở cả backend và frontend.
- Ảnh chụp trang chi tiết ở 1920px và 390px, với một tin có hộp giá và một tin bị ẩn hộp.
- Phần nào chưa làm được, và rủi ro nếu có.
