Sửa hộp "Khoảng giá hợp lý" ở trang chi tiết tin (`ListingDetail` / component price-check trong `frontend-rebuild/src/features/listings/Pages.tsx` và CSS của trang) cho giống bản demo.

## Tham chiếu
Mở `demo/marketplace/index.html#detail?id=4` và rê chuột vào nút ⓘ cạnh "Khoảng giá thị trường". Code mẫu: phần `.mk-tip` trong `demo/marketplace/index.html`, và các class `.mk-tip`, `.mk-tip-box` trong `demo/marketplace/styles.css`.

## Cần làm
1. Bỏ hẳn dòng "Ước tính từ giá mua mới khoảng … ₫ (… kết quả trên Google Shopping)" dưới thanh giá, cùng key i18n của nó nếu không còn dùng ở đâu khác.
2. Đổi tiêu đề hộp thành "Khoảng giá thị trường".
3. Nút ⓘ cạnh tiêu đề hiện popup giải thích khi rê chuột, và cả khi focus bằng bàn phím hoặc chạm trên điện thoại. Không cần bấm mới mở. Nếu đang có cơ chế bấm để mở/đóng ghi chú thì bỏ.
   - Popup nền tối `#1f2329`, chữ sáng, bo 10px, rộng 280px, có mũi tên nhỏ chỉ lên nút ⓘ, nằm ngay dưới nút.
   - Dòng tiêu đề đậm "Khoảng giá thị trường", bên dưới là: "Giá được ước tính từ giá thị trường, điều chỉnh theo tình trạng món đồ và chỉ mang tính chất tham khảo."
   - Làm bằng CSS (`:hover` và `:focus-within`) như demo, không thêm thư viện tooltip.
   - Accessibility: popup có `role="tooltip"` và `id`, nút ⓘ có `aria-label` và `aria-describedby` trỏ tới popup.
4. Thêm hiệu ứng khi hộp giá xuất hiện, giống demo (khối "Khoảng giá" ngay trên `@media (prefers-reduced-motion)` trong `demo/marketplace/styles.css`):
   - Thanh khoảng giá nở ra từ độ rộng 0 (0,6 giây). Chấm giá trượt từ mép trái vào đúng vị trí (0,8 giây). Nhãn giá trên chấm bật lên sau cùng. Nhãn hai đầu và badge mờ dần hiện ra.
   - Dùng `@keyframes` chỉ có `from` để animation tự dừng ở giá trị inline (width, left) đã tính.
   - Chạy lại hiệu ứng mỗi khi đổi sang tin khác (ví dụ đặt `key={listing.id}` cho component hộp giá). Popup ⓘ hiện kèm hiệu ứng trượt lên 4px.
   - Tắt hết hiệu ứng khi người dùng bật `prefers-reduced-motion`.
5. Không đổi backend, API hay cách tính giá.

## Kiểm tra
- `npm run typecheck`, `npm test`, `npm run build` đều qua. Test nào kiểm dòng "Ước tính từ giá mua mới" thì sửa lại.
- Mở tin laptop thật: dòng ước tính đã mất. Rê chuột vào ⓘ thì popup hiện như demo, popup không bị khung hộp cắt mất, và nhấn Tab tới nút ⓘ thì popup cũng hiện.
