# STU Marketplace — TypeScript Migration Plan

Ngày: 15/11/2026. Kế hoạch, chưa cài package, tạo tsconfig hoặc đổi JSX. Giữ React 18, Vite 5, Tailwind CSS 3 và Backend/Auth/RBAC hiện hành.

## 1. Baseline và nguyên tắc

Frontend hiện là JS/JSX; có jsconfig alias `@/*`, @types/react và @types/react-dom major 18; chưa có typescript, typecheck/test/lint scripts. App dùng BrowserRouter, ToastProvider, AuthProvider; Axios interceptor thực hiện refresh rotation/queue và lưu localStorage. Không đổi cơ chế này chỉ để thuận tiện typing.

Chuyển theo dependency, từng miền nhỏ. JS và TS cùng tồn tại tạm thời; file mới dùng TS/TSX, file chưa chuyển vẫn chạy. Không đồng thời nâng framework, thay router, state manager, form library hoặc đổi wire API. Không rename toàn bộ rồi bỏ qua lỗi.

## 2. Thứ tự chuyển đổi và điểm nghiệm thu

| Bước | File/phạm vi dự kiến | Điều kiện hoàn tất |
|---|---|---|
| Đợt 1a | Dependency/version lock, tsconfig app/node, vite-env.d.ts, alias | TypeScript tương thích Vite 5; build hiện tại vẫn chạy, không đổi major framework |
| Đợt 1b | types API/DTO/enum; lib/utils.js → .ts | Type đối chiếu baseline; giữ null/format/role behavior |
| Đợt 1c | components/ui; ToastContext/useToast → TSX/TS | Props/ref/event đúng React 18; trạng thái UI đầy đủ |
| Đợt 1d | Layout/chrome cơ sở không đổi Auth | JS Auth còn dùng được; không ép mọi consumer chuyển một lúc |
| Đợt 2a | client.js, authApi.js, studentApi.js → .ts | Kiểu Axios retry queue/errors/payload; test refresh song song trước merge |
| Đợt 2b | AuthContext/useAuth/ProtectedRoute → TSX/TS | API context giữ tương thích; auth/guard hồi quy đạt |
| Đợt 2c | Auth/verify/profile pages, AuthLayout | React Hook Form + Zod types; không thay password policy/storage |
| Đợt 3–8 | Page/API theo miền listing, interaction, transaction, moderation, billing | Chuyển cùng đợt chức năng tương ứng, không mở rộng Backend |
| Đợt 9 | App/main/routes/error pages và JS còn lại nếu chưa chuyển; cấu hình tooling | Không còn JS/JSX trong src, bỏ allowJs, checks toàn bộ đạt |

AppRoutes có thể chuyển sớm nếu consumer TS/JS ổn định; không dồn đổi URL và guard vào commit chỉ typing. Tách commit chuyển kiểu khỏi thay UI/nghiệp vụ để dễ review/rollback.

## 3. Cấu hình dự kiến — chưa ghi vào project

Chọn phiên bản TypeScript được kiểm chứng với Vite 5 và @types React 18 khi triển khai; dùng package lock, không chọn latest hoặc nâng framework tự động. Cấu hình app dự kiến:

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "lib": ["ES2020", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "jsx": "react-jsx",
    "strict": true,
    "noEmit": true,
    "isolatedModules": true,
    "resolveJsonModule": true,
    "allowSyntheticDefaultImports": true,
    "esModuleInterop": true,
    "forceConsistentCasingInFileNames": true,
    "allowJs": true,
    "checkJs": false,
    "skipLibCheck": true,
    "baseUrl": ".",
    "paths": { "@/*": ["src/*"] },
    "types": ["vite/client"]
  },
  "include": ["src"]
}
```

Strict áp dụng cho TS ngay từ đầu; allowJs/checkJs chỉ là cầu nối, không đánh dấu JS cũ đã type-safe. `skipLibCheck` chỉ bỏ kiểm tra declaration dependency; không dùng để bỏ lỗi mã ứng dụng. Chưa bật exactOptionalPropertyTypes/noUncheckedIndexedAccess toàn bộ ở đầu migration; cân nhắc từng phần sau khi nullability/DTO ổn định.

Config Node riêng cho vite.config.ts dùng `types: ["node"]`, không trộn Node globals vào app. Có thể giữ vite.config.js đến bước chuyển config; Tailwind/PostCSS config JS là tooling, không bắt buộc đổi để gọi src đã hoàn tất TS. Alias phải đồng bộ Vite và TS; thay jsconfig chỉ sau khi tsconfig phủ tương đương. `index.html` đổi entry sang main.tsx đúng lúc main đổi tên.

Script dự kiến: `typecheck` kiểm tra app và Node config với noEmit; `build` chạy typecheck trước vite build sau khi baseline chuyển được. Cầu nối ban đầu có thể giữ build cũ và chạy typecheck riêng, nhưng không tuyên bố build Vite đã kiểm tra kiểu.

## 4. Dependency type và công cụ kiểm thử

| Package | Hành động dự kiến |
|---|---|
| typescript | Bổ sung devDependency, pin phiên bản đã xác minh |
| @types/react, @types/react-dom | Đã có major 18; giữ tương thích React 18, không nâng major |
| @types/node | Bổ sung nếu typecheck Vite/Node config; chọn tương thích môi trường và TS |
| axios/react-router-dom/react-hook-form/zod/lucide-react/clsx/tailwind-merge | Dùng type đi kèm; không thêm @types axios/router v5 cũ |
| ESLint/TypeScript ESLint | Nếu bổ sung quality tooling, cấu hình riêng và xác minh tương thích; không bắt buộc cho runtime |
| Vitest/Testing Library/jsdom/MSW | Chọn bộ tương thích Vite 5 cho unit/integration Auth; test dev-only |
| Playwright | Chỉ khi triển khai browser E2E, không cài/chạy ở Đợt 0 |

Không cài bất kỳ package nào trong Đợt 0. Phiên bản công cụ mới cần kiểm tra tài liệu chính thức trước khi cài; không nâng Vite để đáp ứng test runner mới.

## 5. Kiểu dữ liệu và boundary

- `ApiResponse<T>` cho thành công; error envelope/validation map tách riêng. `catch` dùng unknown và Axios type guard, không ép mọi response thành T bằng cast.
- Giữ DTO theo service: UserProfileResponse và PublicUserProfileResponse riêng; account verification khác student verification request status. PagedResponse chỉ hợp nhất sau đối chiếu cả sáu module.
- Java LocalDateTime biểu diễn chuỗi wire; không tự đổi timezone/append Z. Xác minh timezone server và JSON mẫu trước format lịch hẹn Asia/Ho_Chi_Minh.
- Java Long và BigDecimal: kiểm tra wire format/safe integer thực tế; giữ number nếu wire là number và an toàn, không tự stringify ID/tiền ở request. Nếu có nguy cơ vượt MAX_SAFE_INTEGER, lập quyết định adapter/contract riêng.
- Dữ liệu localStorage dùng parse có bảo vệ/schema tối thiểu, giữ key và semantics; không tạo trạng thái authenticated chỉ từ type assertion. Token không xuất vào log, fixture hay tài liệu.
- Form: kiểu input/output Zod và React Hook Form phải khớp (đặc biệt price/conditionPercent từ HTML string). Không biến chuỗi rỗng optional thành 0 ngoài ý muốn.
- Button forwardRef dùng React 18 types; không dùng mẫu ref-as-prop yêu cầu React 19. Hook context có kiểu nullable và guard rõ ràng.
- Axios `_retry` là extension type được khai báo; failedQueue có resolve/reject và token rõ kiểu. Không đổi retry timing hoặc dùng non-null assertion để bỏ qua config thiếu.
- Dữ liệu Backend chỉ là trust boundary, TS không validate runtime. Chọn Zod cho response trọng yếu khi có fixture, không tự bịa schema bắt buộc field server có thể null.

## 6. Rủi ro Authentication và hồi quy

| Rủi ro | Cách kiểm tra bắt buộc trước chuyển Auth |
|---|---|
| Mất session do đổi key/payload | Giữ accessToken/refreshToken/user; reload có token và profile hợp lệ giữ đăng nhập |
| Refresh queue/race | Nhiều request 401 chỉ một refresh; mọi waiter retry với token mới; refresh fail không treo queue |
| Missing refresh token | Kiểm tra nhánh thiếu token: code hiện đặt isRefreshing trước nhánh return; ghi baseline lỗi nếu tái hiện, không lén sửa trong commit type-only |
| Context và storage khác token | Kiểm tra interceptor rotate token nhưng context có đồng bộ không; không “sửa” bằng đổi isAuthenticated ngoài phạm vi |
| React StrictMode init kép | Quan sát effect/init profile và refresh; không che lỗi bằng bỏ StrictMode |
| Đổi role/guard | S/M/A, ROLE_ normalization, LOCKED/SUSPENDED, guard loading, unauthorized phải giữ |
| Return URL | Test state.from của guard và redirect query của interceptor; không open redirect |
| Logout thất bại mạng | Client vẫn clear session như trước; route private không còn dữ liệu |
| Verify flow | note đúng DTO; APPROVED khác VERIFIED; refresh profile sau submit giữ behavior |
| Forgot/reset | Generic anti-enumeration giữ nguyên; chưa có email delivery thật, không tuyên bố reset journey đầy đủ |

Trước sửa Auth ở Đợt 2, chạy và lưu baseline có chọn lọc: login/register/logout, reload phiên, 401 rotation, refresh expired/revoked/missing, 403 account/role, network timeout, localStorage JSON hỏng, return destination. Integration test dùng response fixture/simulated transport để xác định behavior; E2E dùng tài khoản kiểm thử được duyệt. Không đưa mật khẩu/token thật vào Git. Không làm test thay đổi dữ liệu production.

Test phải kiểm tra hành vi quan sát được, không chỉ snapshot implementation. Khi thấy lỗi có sẵn, ghi issue/risk và tách quyết định sửa; type migration không được âm thầm thay Auth/RBAC đang hoạt động.

## 7. Tiêu chí hoàn thành

- Mỗi đợt: file đã chuyển không lỗi strict typecheck; build đạt; không broad any/ts-ignore để che vấn đề. Ngoại lệ type phải có lý do và phạm vi cụ thể.
- Đợt 9: không còn `.js/.jsx` trong src; bỏ allowJs/checkJs cầu nối, toàn src nằm trong typecheck; Vite entry/alias nhất quán; config Node được kiểm tra nếu đã chuyển TS.
- Auth regression và browser smoke các vai trò đạt; DTO khớp fixture Backend, lỗi/nullable xử lý rõ; không thay endpoint, token storage, RBAC, Backend/database.
- Kiểm tra Git diff xác nhận không nâng major React/Vite/Tailwind và không chạm Backend. Dependency lock có thể thay ở đợt được duyệt để thêm TS, phải review diff.
- Rollback bằng commit theo đợt trong nhánh làm việc, không reset/xóa thay đổi của người dùng. Đợt 0 không commit hoặc đổi branch tự động.

Hoàn tất tài liệu này không cho phép tự khởi động Đợt 1. Chờ người dùng nghiệm thu baseline.
