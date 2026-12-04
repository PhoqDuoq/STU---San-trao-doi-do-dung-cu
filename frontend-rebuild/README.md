# STU Marketplace — giao diện chính thức

Đây là giao diện chính thức của dự án, thay thế hoàn toàn bản cũ `../frontend`. Có Home/Discovery, `/listings/:id`, `/sellers/:id`, `/favorites`, đăng nhập tối thiểu `/login` và phiên tài khoản `/account`. Không triển khai đăng tin, chat, thanh toán hoặc giao dịch. Không dùng mã nguồn frontend cũ.

```powershell
Set-Location 'D:\Do_an\Luan van\STU\San trao doi do dung cu\frontend-rebuild'
npm.cmd ci
npm.cmd run dev
```

Mở http://127.0.0.1:5176/ hoặc /listings. Vite proxy `/api` tới http://localhost:8080. Backend cần Gateway, listing-service 8082, identity-service 8081, interaction-service 8083 và MySQL đã cấu hình; không sửa CORS. Không đặt secrets vào VITE_ variables. Production cần reverse proxy cùng origin được nghiệm thu riêng. Nếu 5176 đã chạy chỉ mở URL, không chạy trùng cổng.

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
# Giữ Vite đang chạy, Edge đã cài:
npm.cmd run test:browser
# Chỉ GET dữ liệu Backend thật, chụp ảnh mới theo timestamp:
node tests/verify-live.mjs
# R2: chỉ GET nghiệp vụ; có thể đăng nhập test bằng env nếu được cấp:
node tests/verify-r2-live.mjs
```

Browser suite dùng fixture phân trang chỉ trong tests; mỗi lần chạy mặc định tạo thư mục timestamp riêng ở `../tmp/rebuild-r1/`. `verify-live.mjs` không dùng mock, không thực hiện nghiệp vụ ghi; ảnh thật nằm dưới `docs/evidence/rebuild-r1-1-live/<timestamp>/`. Chỉ chạy khi dataset có ít nhất một tin công khai để kiểm tra gallery/card.

`verify-r2-live.mjs` lưu dưới `docs/evidence/rebuild-r2-live/<timestamp>/`; nhận `STU_TEST_USERNAME`, `STU_TEST_PASSWORD` qua môi trường nếu muốn kiểm tra login + GET favorites thật. Không lưu credentials/token vào artifact; không tạo tài khoản, POST/DELETE favorites hoặc sửa dữ liệu nghiệp vụ. Không đưa credentials vào file nguồn.

UI add/delete favorite chỉ chạy khi người dùng bấm. Nếu chỉ xem dataset hiện tại, không bấm lưu/bỏ lưu khi chưa cho phép thay đổi record. Sau login, quay lại trang trước nhưng không tự lưu tin. Public client không gắn JWT; protected client dùng keys accessToken/refreshToken/user và auth endpoints hiện hành. Cổng 5176 có localStorage riêng, không sao chép token từ 5173. Favorites hydrate tối đa 12 tin/trang; tin ẩn/lỗi có trạng thái unavailable và retry. Chưa có API seller listings.

Báo cáo: [R2 acceptance](../docs/FRONTEND_REBUILD_R2_ACCEPTANCE.md).

Toolchain React 18 / Vite 5 / Tailwind 3 / strict TypeScript; lockfile xuất phát từ bộ dependency đã có, cài độc lập, không nâng cấp. Không dùng component hoặc import source từ frontend cũ. Chưa có cấu hình lint trong dự án mới; không báo lint PASS. Không suy diễn storageKey thành URL: chờ MEDIA-001.
