Làm lại giao diện trang chi tiết tin (`/listings/:id`) cho giống màn `#detail` của bản demo.

## Tham chiếu
- Demo: mở `demo/marketplace/index.html#detail?id=4`. Phần HTML là `<section id="v-detail">` trong `demo/marketplace/index.html`, CSS là các class `.detail-*`, `.gallery*`, `.market`, `.mk-*`, `.seller*`, `.ask*` trong `demo/marketplace/styles.css`, logic là `renderDetail` và `renderMarket` trong `demo/marketplace/app.js`.
- App thật: `ListingDetail` trong `frontend-rebuild/src/features/listings/Pages.tsx`, CSS trong `features/listings/r2.css`. Dữ liệu lấy từ `GET /api/v1/listings/:id` (kiểu `Listing` trong `shared/api.ts`).

## Bố cục cần đạt (như demo)
1. Breadcrumb: Trang chủ / <Danh mục> / <Tên tin>. Bỏ mục "Khám phá".
2. Một thẻ trắng chia 2 cột:
   - Trái: ảnh chính nền sáng (không dùng nền đen), bo 12px, ảnh `object-fit: contain`. Có nút ‹ › tròn ở hai bên, nhãn "1/5" ở góc dưới phải. Dải ảnh nhỏ bên dưới, ảnh đang chọn có viền `--brand-deep`. Giữ tính năng bấm để phóng to và dùng phím ← → để chuyển ảnh.
   - Phải, theo thứ tự: tiêu đề và nút "Lưu" (viền, icon tim) cùng một hàng; dòng "Tình trạng · còn X%"; giá chữ to màu `--price`; hộp "Khoảng giá thị trường"; "Đăng X giờ trước" (thời gian tương đối); nút lớn "Chat với người bán" màu `--brand`; khối người bán (avatar chữ cái đầu, tên, trạng thái hoạt động, số đã bán, điểm đánh giá, nút "Xem trang" dẫn tới `/sellers/:sellerId`); ô "Nhắn hỏi người bán..." có nút Gửi và 4 câu hỏi nhanh dạng chip.
3. Bên dưới là thẻ "Mô tả chi tiết", rồi "Thông số", nút "Báo cáo tin", và "Tin tương tự" như demo. Khung "Chú ý an toàn" chuyển thành một dòng nhỏ dưới nút chat hoặc đặt cuối trang. Không để nó thành cột riêng.
4. Bỏ "Tin #23", "Đang hiển thị" và "Xem tin nhắn của tôi" khỏi khu vực chính. Nếu người xem là chủ tin thì thay nút chat bằng "Sửa tin" và "Quản lý tin".
5. Không hiển thị địa chỉ hay vị trí ở bất cứ đâu.

## Dữ liệu chưa có thì làm thế nào
- Hộp "Khoảng giá thị trường": backend chưa có API thì ẨN hộp, đặt component sẵn và ghi `// TODO: cần endpoint giá thị trường (phân vị 25–75 tin cùng loại đã bán 90 ngày)`. Không dùng số giả.
- Số đã bán, điểm đánh giá, tỉ lệ phản hồi của người bán: nếu API hồ sơ người bán có thì hiển thị, không có thì ẩn từng mục. Không bịa số.
- Ô nhắn hỏi và chip câu hỏi nhanh: dùng API chat sẵn có trong `features/chat/api.ts` để tạo hoặc mở hội thoại với người bán rồi gửi tin. Nếu không gửi thẳng được thì chuyển sang `/chat/:id` và điền sẵn nội dung. Chip bấm vào sẽ điền chữ vào ô, không gửi ngay. Chưa đăng nhập thì chuyển sang `/login`.

## Ràng buộc
- Chỉ sửa `Pages.tsx` (phần ListingDetail) và CSS của trang này. Không đổi API, route hay kiểu dữ liệu. Dùng lucide-react cho icon. Không thêm dependency.
- Chuỗi hiển thị đi qua `t()` và thêm key vào `locales/vi.json`.
- Giữ accessibility: aria-label cho nút icon, alt cho ảnh, focus ring, thao tác được bằng bàn phím.

## Kiểm tra
- `npm run typecheck`, `npm test`, `npm run build` đều qua.
- Mở song song demo `#detail?id=4` và app `/listings/<id có nhiều ảnh>` ở 1920px, 1366px và 390px. Chụp màn hình và liệt kê chỗ còn khác.
- Thử thêm tin không có ảnh, tin 1 ảnh, và xem tin của chính mình.
