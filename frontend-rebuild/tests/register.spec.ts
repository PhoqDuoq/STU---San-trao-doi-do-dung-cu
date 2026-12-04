import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const envelope = (data: unknown) => ({ success: true, code: 200, message: 'Fixture', data, timestamp: '2026-11-16' });
const user = { id: 78, fullName: 'Sinh viên fixture', roles: ['STUDENT'], accountStatus: 'ACTIVE', verificationStatus: 'PENDING' };
test.beforeEach(async ({ page }) => {
  // Covers EVERY API, including auth; no test writes can reach Backend.
  await page.route('**/api/**', route => route.fulfill({ status: 404, json: { success: false, message: 'Unmocked fixture' } }));
  await page.route('**/api/v1/categories', route => route.fulfill({ json: envelope([]) }));
  await page.route('**/api/v1/users/me', route => route.fulfill({ json: envelope(user) }));
});
async function fill(page: import('@playwright/test').Page) {
  await page.getByLabel('Họ và tên *', { exact: true }).fill(' Sinh viên fixture ');
  await page.getByLabel('Email *', { exact: true }).fill(' Student@Example.com ');
  await page.getByLabel('Mật khẩu *', { exact: true }).fill(' fixture-pass ');
}
for (const width of [375, 1440]) test(`register ${width}px validation keyboard and success — MOCK`, async ({ page }, info) => {
  const errors: string[] = []; page.on('pageerror', error => errors.push(error.message)); page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  await page.setViewportSize({ width, height: 960 }); let calls = 0; let payload: unknown;
  await page.route('**/api/v1/auth/register', route => { calls++; payload = route.request().postDataJSON(); return route.fulfill({ status: 201, json: envelope({ accessToken: 'fixture-register', refreshToken: 'fixture-refresh', tokenType: 'Bearer', expiresIn: 3600, user }) }); });
  await page.goto('/login'); await page.getByRole('link', { name: 'Tạo tài khoản', exact: true }).click(); await expect(page).toHaveURL(/register/);
  await page.getByRole('button', { name: 'Tạo tài khoản', exact: true }).click(); await expect(page.getByRole('alert')).toBeFocused(); expect(calls).toBe(0);
  await fill(page); await page.getByLabel('Mã sinh viên', { exact: true }).fill('dh52001234'); await page.getByLabel('Số điện thoại', { exact: true }).fill('0912345678');
  await page.getByRole('button', { name: 'Hiện mật khẩu' }).click(); await expect(page.getByLabel('Mật khẩu *', { exact: true })).toHaveAttribute('type', 'text'); await page.getByRole('button', { name: 'Ẩn mật khẩu' }).click();
  await page.getByLabel('Email *', { exact: true }).focus(); await page.keyboard.press('Tab'); await expect(page.getByLabel('Mật khẩu *', { exact: true })).toBeFocused();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path: info.outputPath(`register-${width}-MOCK.png`), fullPage: true });
  await page.getByRole('button', { name: 'Tạo tài khoản', exact: true }).click(); await expect(page).toHaveURL(/account$/); await expect(page.getByText(/Xác minh sinh viên: Chưa hoàn tất/)).toBeVisible();
  expect(calls).toBe(1); expect(payload).toEqual({ fullName: 'Sinh viên fixture', email: 'student@example.com', password: ' fixture-pass ', studentCode: 'DH52001234', phone: '0912345678' }); expect(errors).toEqual([]);
});
test('optional fields omitted, request is single-flight and redirect stays internal', async ({ page }) => {
  let release!: () => void; const gate = new Promise<void>(resolve => { release = resolve; }); let calls = 0;
  await page.route('**/api/v1/auth/register', async route => { calls++; expect(route.request().postDataJSON()).not.toHaveProperty('phone'); expect(route.request().postDataJSON()).not.toHaveProperty('studentCode'); await gate; await route.fulfill({ status: 201, json: envelope({ accessToken: 'fixture', refreshToken: 'fixture-refresh', user }) }); });
  await page.goto('/register?redirect=https://evil.test'); await fill(page); await page.getByRole('button', { name: 'Tạo tài khoản', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Đang tạo tài khoản…' })).toBeDisabled(); expect(calls).toBe(1); release(); await expect(page).toHaveURL(/favorites$/);
});
for (const code of [1002, 1009]) test(`duplicate ${code} keeps input and maps error — MOCK`, async ({ page }) => {
  await page.route('**/api/v1/auth/register', route => route.fulfill({ status: 409, json: { success: false, code, message: 'Internal fixture message not shown' } }));
  await page.goto('/register'); await fill(page); await page.getByRole('button', { name: 'Tạo tài khoản', exact: true }).click();
  await expect(page.getByRole('alert')).toBeFocused(); await expect(page.getByLabel(code === 1002 ? 'Email *' : 'Mã sinh viên', { exact: true })).toHaveAttribute('aria-invalid', 'true'); await expect(page.getByLabel('Họ và tên *', { exact: true })).toHaveValue(' Sinh viên fixture '); expect(await page.evaluate(() => localStorage.getItem('accessToken'))).toBeNull();
});
test('network uncertainty does not automatically resend and server field errors stay accessible', async ({ page }) => {
  let calls = 0; await page.route('**/api/v1/auth/register', route => { calls++; return route.abort('failed'); });
  await page.goto('/register'); await fill(page); await page.getByRole('button', { name: 'Tạo tài khoản', exact: true }).click(); await expect(page.getByRole('alert')).toContainText('hãy thử đăng nhập'); expect(calls).toBe(1);
  await page.route('**/api/v1/auth/register', route => route.fulfill({ status: 400, json: { success: false, data: { email: 'Invalid', role: 'not allowed' } } }));
  await page.getByRole('button', { name: 'Tạo tài khoản', exact: true }).click(); await expect(page.getByLabel('Email *', { exact: true })).toHaveAttribute('aria-invalid', 'true'); await expect(page.getByRole('alert')).not.toContainText('role');
});
test('login/register navigation preserves safe return and stale register cannot replace B', async ({ page }) => {
  let release!: () => void; const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/v1/auth/register', async route => { await gate; await route.fulfill({ status: 201, json: envelope({ accessToken: 'fixture-A', refreshToken: 'refresh-A', user }) }); });
  await page.goto('/login?redirect=%2Flistings%2Fnew'); await page.getByRole('link', { name: 'Tạo tài khoản', exact: true }).click(); await expect(page).toHaveURL(/register\?redirect=%2Flistings%2Fnew/); await fill(page); await page.getByRole('button', { name: 'Tạo tài khoản', exact: true }).click();
  await page.evaluate(() => { localStorage.setItem('accessToken', 'fixture-B'); localStorage.setItem('refreshToken', 'refresh-B'); }); release();
  await expect(page.getByRole('alert')).toContainText('Phiên đăng nhập đã thay đổi'); expect(await page.evaluate(() => localStorage.getItem('accessToken'))).toBe('fixture-B');
});
