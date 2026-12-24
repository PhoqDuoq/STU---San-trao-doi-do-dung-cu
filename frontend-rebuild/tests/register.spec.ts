import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const envelope = (data: unknown) => ({ success: true, code: 200, message: 'Fixture', data, timestamp: '2026-12-21' });
const user = { id: 78, fullName: 'Nguyễn Minh Khang', roles: ['STUDENT'], accountStatus: 'ACTIVE', verificationStatus: 'VERIFIED' };
test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); // axe must not measure contrast mid-fade
  // Covers EVERY API, including auth; no test writes can reach Backend.
  await page.route('**/api/**', route => route.fulfill({ status: 404, json: { success: false, message: 'Unmocked fixture' } }));
  await page.route('**/api/v1/categories', route => route.fulfill({ json: envelope([]) }));
});

for (const width of [375, 1440]) test(`signup step 1 ${width}px: school email only, then the code form with resend countdown — MOCK`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 }); let calls = 0; let payload: unknown;
  await page.route('**/api/v1/auth/signup/start', route => { calls++; payload = route.request().postDataJSON(); return route.fulfill({ json: envelope({ email: 'dh52200001@student.stu.edu.vn', sent: true, message: 'sent' }) }); });
  await page.goto('/login'); await page.getByRole('link', { name: 'Tạo tài khoản', exact: true }).click(); await expect(page).toHaveURL(/register$/);
  await page.getByLabel('Email sinh viên').fill('an@gmail.com'); await page.getByRole('button', { name: 'Gửi mã xác nhận' }).click();
  await expect(page.getByLabel('Email sinh viên')).toHaveAttribute('aria-invalid', 'true'); await expect(page.getByLabel('Email sinh viên')).toBeFocused(); expect(calls).toBe(0);
  await page.getByLabel('Email sinh viên').fill(' DH52200001@student.stu.edu.vn '); await page.getByRole('button', { name: 'Gửi mã xác nhận' }).click();
  await expect(page.getByRole('heading', { name: 'Kiểm tra email' })).toBeVisible(); await expect(page.getByText('dh52200001@student.stu.edu.vn')).toBeVisible();
  await expect(page.getByRole('button', { name: /Gửi lại sau \d+ giây/ })).toBeDisabled();
  expect(calls).toBe(1); expect(payload).toEqual({ email: 'DH52200001@student.stu.edu.vn' });
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('signup: a wrong code is reported on the field, the right one opens step 2 — MOCK', async ({ page }) => {
  const sent: unknown[] = [];
  await page.route('**/api/v1/auth/signup/start', route => route.fulfill({ json: envelope({ email: 'dh52200001@student.stu.edu.vn', sent: true, message: 'sent' }) }));
  await page.route('**/api/v1/auth/signup/verify', route => { const body = route.request().postDataJSON(); sent.push(body); return body.code === '123456' ? route.fulfill({ json: envelope({ token: 'signup-token' }) }) : route.fulfill({ status: 400, json: { success: false, code: 1012, message: 'raw' } }); });
  await page.goto('/register'); await page.getByLabel('Email sinh viên').fill('dh52200001@student.stu.edu.vn'); await page.getByRole('button', { name: 'Gửi mã xác nhận' }).click();
  const code = page.getByLabel('Mã xác nhận'); const confirm = page.getByRole('button', { name: 'Xác nhận', exact: true });
  await code.fill('12a3'); await expect(code).toHaveValue('123'); await confirm.click(); await expect(code).toHaveAttribute('aria-invalid', 'true'); expect(sent).toEqual([]);
  await code.fill('000000'); await confirm.click(); await expect(page.getByText('Mã xác nhận không đúng')).toBeVisible();
  await code.fill('123456'); await confirm.click(); await expect(page).toHaveURL(/register\/complete\?token=signup-token$/);
  expect(sent).toEqual(['000000', '123456'].map(value => ({ email: 'dh52200001@student.stu.edu.vn', code: value })));
});

test('forgot password: code and new password are sent together — MOCK', async ({ page }) => {
  let payload: unknown;
  await page.route('**/api/v1/auth/forgot-password', route => route.fulfill({ json: envelope(null) }));
  await page.route('**/api/v1/auth/reset-password', route => { payload = route.request().postDataJSON(); return route.fulfill({ json: envelope(null) }); });
  await page.goto('/forgot-password'); await page.getByLabel('Email tài khoản').fill('dh52200001@student.stu.edu.vn'); await page.getByRole('button', { name: 'Gửi mã đặt lại' }).click();
  await expect(page.getByRole('button', { name: /Gửi lại sau \d+ giây/ })).toBeDisabled();
  await page.getByRole('button', { name: 'Lưu mật khẩu mới' }).click(); await expect(page.getByLabel('Mã xác nhận')).toBeFocused(); expect(payload).toBeUndefined();
  await page.getByLabel('Mã xác nhận').fill('123456'); await page.getByLabel('Mật khẩu mới', { exact: true }).fill('secret-123'); await page.getByLabel('Nhập lại mật khẩu mới').fill('secret-123');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole('button', { name: 'Lưu mật khẩu mới' }).click(); await expect(page.getByText('Đặt lại mật khẩu thành công.')).toBeVisible();
  expect(payload).toEqual({ email: 'dh52200001@student.stu.edu.vn', code: '123456', newPassword: 'secret-123' });
});

test('signup step 1: existing account is reported on the email field — MOCK', async ({ page }) => {
  await page.route('**/api/v1/auth/signup/start', route => route.fulfill({ status: 409, json: { success: false, code: 1002, message: 'Internal fixture message not shown' } }));
  await page.goto('/register'); await page.getByLabel('Email sinh viên').fill('dh52100123@student.stu.edu.vn'); await page.getByRole('button', { name: 'Gửi mã xác nhận' }).click();
  await expect(page.getByText('Email đã được đăng ký')).toBeVisible(); await expect(page.getByLabel('Email sinh viên')).toHaveAttribute('aria-invalid', 'true');
});

test('signup step 2: name and student code come from the server, only token and typed fields are sent — MOCK', async ({ page }) => {
  let payload: unknown;
  await page.route('**/api/v1/auth/signup/profile**', route => route.fulfill({ json: envelope({ email: 'dh52200001@student.stu.edu.vn', studentCode: 'DH52200001', fullName: 'Nguyễn Minh Khang' }) }));
  await page.route('**/api/v1/auth/signup/complete', route => { payload = route.request().postDataJSON(); return route.fulfill({ status: 201, json: envelope({ accessToken: 'fixture', refreshToken: 'fixture-refresh', tokenType: 'Bearer', expiresIn: 3600, user }) }); });
  await page.route('**/api/v1/users/me', route => route.fulfill({ json: envelope(user) }));
  await page.goto('/register/complete?token=signup-token');
  await expect(page.getByLabel('Họ và tên')).toHaveValue('Nguyễn Minh Khang'); await expect(page.getByLabel('Họ và tên')).toHaveAttribute('readonly', '');
  await expect(page.getByLabel('Mã số sinh viên')).toHaveValue('DH52200001');
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click(); await expect(page.getByLabel(/Số điện thoại/)).toBeFocused(); expect(payload).toBeUndefined();
  await page.getByLabel(/Số điện thoại/).fill('0901234567'); await page.getByLabel(/Ngày sinh/).fill('2004-05-06'); await page.getByLabel(/Số CCCD/).fill('079204001234'); await page.getByLabel(/Địa chỉ thường trú/).fill('180 Cao Lỗ, Quận 8'); await page.getByLabel(/^Mật khẩu/).fill('secret-123'); await page.getByLabel(/Nhập lại mật khẩu/).fill('secret-123');
  await page.getByRole('checkbox').check();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click(); await expect(page).toHaveURL(/\/$/);
  expect(payload).toEqual({ token: 'signup-token', phone: '0901234567', birthDate: '2004-05-06', citizenId: '079204001234', permanentAddress: '180 Cao Lỗ, Quận 8', password: 'secret-123' });
});

test('signup step 2: a student missing from the directory types their name — MOCK', async ({ page }) => {
  let payload: unknown;
  await page.route('**/api/v1/auth/signup/profile**', route => route.fulfill({ json: envelope({ email: 'dh59999999@student.stu.edu.vn', studentCode: 'DH59999999', fullName: null }) }));
  await page.route('**/api/v1/auth/signup/complete', route => { payload = route.request().postDataJSON(); return route.fulfill({ status: 201, json: envelope({ accessToken: 'fixture', refreshToken: 'fixture-refresh', tokenType: 'Bearer', expiresIn: 3600, user }) }); });
  await page.route('**/api/v1/users/me', route => route.fulfill({ json: envelope(user) }));
  await page.goto('/register/complete?token=signup-token');
  await expect(page.getByLabel('Mã số sinh viên')).toHaveValue('DH59999999');
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click(); await expect(page.getByLabel(/Họ và tên/)).toBeFocused(); expect(payload).toBeUndefined();
  await page.getByLabel(/Họ và tên/).fill(' Trần Thị Mới '); await page.getByLabel(/Số điện thoại/).fill('0901234567'); await page.getByLabel(/Ngày sinh/).fill('2004-05-06'); await page.getByLabel(/Số CCCD/).fill('079204001234'); await page.getByLabel(/Địa chỉ thường trú/).fill('180 Cao Lỗ'); await page.getByLabel(/^Mật khẩu/).fill('secret-123'); await page.getByLabel(/Nhập lại mật khẩu/).fill('secret-123');
  await page.getByRole('checkbox').check(); await page.getByRole('button', { name: 'Tạo tài khoản' }).click(); await expect(page).toHaveURL(/\/$/);
  expect(payload).toMatchObject({ token: 'signup-token', fullName: 'Trần Thị Mới' });
});

test('signup step 2: expired session offers a new code — MOCK', async ({ page }) => {
  await page.route('**/api/v1/auth/signup/profile**', route => route.fulfill({ status: 400, json: { success: false, code: 1012, message: 'raw' } }));
  await page.goto('/register/complete?token=old'); await expect(page.getByRole('alert')).toContainText('hết hạn');
  await expect(page.getByRole('link', { name: 'Nhận mã mới' })).toHaveAttribute('href', '/register');
});
