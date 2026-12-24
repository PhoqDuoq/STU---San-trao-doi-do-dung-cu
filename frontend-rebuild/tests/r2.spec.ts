import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const env = (data: unknown) => ({ success: true, code: 200, message: 'OK', data, timestamp: '2026-11-16T00:00:00Z' });
const category = { id: 1, parentId: null, name: 'Giáo trình', slug: 'giao-trinh', isActive: true, createdAt: '2026-01-01' };
const listing = { id: 10, sellerId: 4, category, title: 'Giáo trình kỹ thuật dành cho sinh viên STU', description: 'Sách còn đủ trang.\nCó ghi chú ở một số chương. Kiểm tra trực tiếp khi nhận.', price: 85000, itemCondition: 'USED', conditionPercent: 85, status: 'PUBLISHED', createdAt: '2026-11-01T09:00:00', publishedAt: '2026-11-02T09:00:00', images: [{ id: 1, storageKey: 'private-key-not-a-url.png', sortOrder: 0, mimeType: 'image/png' }] };
const seller = { id: 4, fullName: 'Sinh viên STU — dữ liệu kiểm thử', faculty: null, department: null, verificationStatus: 'VERIFIED', studentVerified: false, createdAt: '2026-01-02T00:00:00' };
const user = { id: 8, fullName: 'Tài khoản kiểm thử', roles: ['STUDENT'], accountStatus: 'ACTIVE', verificationStatus: 'PENDING' };
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', route => route.fulfill({ status: 404, json: { success: false, message: 'Unmocked test endpoint' } }));
  await page.route('**/api/v1/categories', route => route.fulfill({ json: env([category]) }));
  await page.route('**/api/v1/listings/10', route => route.fulfill({ json: env(listing) }));
  await page.route('**/api/v1/users/4/public', route => route.fulfill({ json: env({ ...seller, email: 'DO_NOT_RENDER', phone: 'DO_NOT_RENDER', studentCode: 'DO_NOT_RENDER' }) }));
  await page.route('**/api/v1/users/me', route => route.fulfill({ json: env(user) }));
  await page.route('**/api/v1/favorites/check/10', route => route.fulfill({ json: env({ favorited: false }) }));
});
for (const width of [375, 768, 1024, 1280, 1440, 1920]) for (const path of ['/listings/10', '/sellers/4', '/favorites']) test(`${path} R2 at ${width}px`, async ({ page }, info) => {
  const errors: string[] = []; const imageRequests: string[] = [];
  page.on('pageerror', error => errors.push(error.message)); page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('request', request => { if (request.url().includes('private-key')) imageRequests.push(request.url()); });
  await page.setViewportSize({ width, height: 960 }); await page.goto(path); await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  if (path.startsWith('/listings')) { await expect(page.getByRole('heading', { name: listing.title, exact: true })).toBeVisible(); await expect(page.getByText(seller.fullName)).toBeVisible(); }
  if (path.startsWith('/sellers')) { await expect(page.getByText(seller.fullName)).toBeVisible(); await expect(page.getByText('DO_NOT_RENDER')).toHaveCount(0); }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.evaluate(() => Promise.all(document.getAnimations().map(a => a.finished)));
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]); expect(errors).toEqual([]); expect(imageRequests).toEqual([]);
  await page.screenshot({ path: info.outputPath(`${path.split('/')[1]}-${width}-MOCK.png`), fullPage: true });
});
test('guest saves only after login, with original payload/storage and safe return', async ({ page }) => {
  let writes = 0; let saved = false;
  await page.route('**/api/v1/favorites/check/10', route => route.fulfill({ json: env({ favorited: saved }) }));
  await page.route('**/api/v1/auth/login', async route => { expect(route.request().postDataJSON()).toEqual({ emailOrStudentCode: 'student@stu.test', password: 'test-password' }); await route.fulfill({ json: env({ accessToken: 'fixture-access', refreshToken: 'fixture-refresh', user }) }); });
  await page.route('**/api/v1/favorites', async route => { writes++; expect(route.request().headers().authorization).toBe('Bearer fixture-access'); expect(route.request().postDataJSON()).toEqual({ listingId: 10 }); saved = true; await route.fulfill({ status: 201, json: env({ id: 1, userId: 8, listingId: 10, createdAt: '2026-11-16' }) }); });
  await page.goto('/listings/10'); await page.getByRole('button', { name: `Lưu ${listing.title}`, exact: true }).click(); await expect(page).toHaveURL(/login\?redirect=/); expect(writes).toBe(0);
  await page.getByLabel('Email hoặc mã sinh viên').fill('student@stu.test'); await page.getByLabel('Mật khẩu', { exact: true }).fill('test-password'); await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page).toHaveURL(/\/listings\/10$/); await expect(page.getByRole('button', { name: `Lưu ${listing.title}`, exact: true })).toBeEnabled();
  await page.getByRole('button', { name: `Lưu ${listing.title}`, exact: true }).click(); await expect(page.getByRole('button', { name: `Bỏ lưu ${listing.title}` })).toHaveAttribute('aria-pressed', 'true'); expect(writes).toBe(1);
  expect(await page.evaluate(() => [localStorage.getItem('accessToken'), localStorage.getItem('refreshToken')])).toEqual(['fixture-access', 'fixture-refresh']);
  await page.reload(); await expect(page.getByRole('button', { name: `Bỏ lưu ${listing.title}` })).toHaveAttribute('aria-pressed', 'true');
});
test('saved page hydrates IDs, handles unavailable records and removes a favorite', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('accessToken', 'fixture-access'); }); let removed = false;
  await page.route('**/api/v1/favorites/my-favorites?**', route => route.fulfill({ json: env({ content: removed ? [] : [{ id: 1, userId: 8, listingId: 10, createdAt: '2026-11-16' }, { id: 2, userId: 8, listingId: 999, createdAt: '2026-11-15' }], page: 0, size: 12, totalElements: removed ? 0 : 2, totalPages: removed ? 0 : 1, last: true }) }));
  await page.route('**/api/v1/favorites/check/10', route => route.fulfill({ json: env({ favorited: true }) }));
  await page.route('**/api/v1/favorites/check/999', route => route.fulfill({ json: env({ favorited: true }) }));
  await page.route('**/api/v1/favorites/10', async route => { expect(route.request().method()).toBe('DELETE'); removed = true; await route.fulfill({ json: env(null) }); });
  await page.goto('/favorites'); await expect(page.getByText(listing.title, { exact: true })).toBeVisible(); await expect(page.getByText('Tin #999 không còn hiển thị')).toBeVisible();
  await page.getByRole('button', { name: `Bỏ lưu ${listing.title}`, exact: true }).click(); await expect(page.getByText('Bạn chưa lưu tin đăng nào')).toBeVisible();
});
for (const status of [401, 403, 404, 500]) test(`detail HTTP ${status} and retry without losing public navigation`, async ({ page }) => {
  let failed = true; await page.route('**/api/v1/listings/10', route => failed ? route.fulfill({ status, json: { success: false, message: 'Test error' } }) : route.fulfill({ json: env(listing) }));
  await page.goto('/listings/10'); await expect(page.getByRole('alert')).toContainText('Chưa xem được tin đăng'); failed = false; await page.getByRole('button', { name: 'Thử lại', exact: true }).click(); await expect(page.getByRole('heading', { name: listing.title })).toBeVisible();
});
test('favorite write failure rechecks server before another write and prevents double submission', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('accessToken', 'valid'); }); let writes = 0; let checks = 0;
  let release!: () => void; const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/v1/favorites/check/10', route => { checks++; return route.fulfill({ json: env({ favorited: false }) }); });
  await page.route('**/api/v1/favorites', async route => { writes++; await gate; await route.fulfill({ status: 503, json: { success: false } }); });
  await page.goto('/listings/10'); const save = page.getByRole('button', { name: `Lưu ${listing.title}`, exact: true }); await expect(save).toBeEnabled(); await save.click();
  await expect(save).toBeDisabled(); await page.keyboard.press('Enter'); expect(writes).toBe(1); release();
  await expect(page.getByRole('alert')).toContainText('Máy chủ'); await page.getByRole('button', { name: /Thử kiểm tra lại yêu thích/ }).click(); await expect(save).toBeEnabled(); expect(writes).toBe(1); expect(checks).toBeGreaterThanOrEqual(2);
});

for (const width of [375, 768, 1024, 1280, 1440, 1920]) test(`authenticated favorites grid at ${width}px`, async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('accessToken', 'valid'); });
  await page.route(/\/api\/v1\/listings\/\d+$/, route => route.fulfill({ json: env({ ...listing, id: Number(route.request().url().split('/').at(-1)) }) }));
  await page.route('**/api/v1/favorites/check/*', route => route.fulfill({ json: env({ favorited: true }) }));
  await page.route('**/api/v1/favorites/my-favorites?**', route => route.fulfill({ json: env({ content: Array.from({ length: 12 }, (_, i) => ({ id: i + 1, listingId: i + 10, userId: 8, createdAt: '2026-11-16' })), page: 0, size: 12, totalElements: 12, totalPages: 1, last: true }) }));
  await page.setViewportSize({ width, height: 960 }); await page.goto('/favorites'); await expect(page.getByRole('article')).toHaveCount(12);
  await expect(page.locator('.save-button:disabled')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.evaluate(() => Promise.all(document.getAnimations().map(a => a.finished)));
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
test('favorites error retries, logout clears private state and preserves public pages', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('accessToken', 'valid'); localStorage.setItem('refreshToken', 'refresh'); }); let fail = true;
  await page.route('**/api/v1/favorites/my-favorites?**', route => fail ? route.fulfill({ status: 500, json: { success: false } }) : route.fulfill({ json: env({ content: [], page: 0, size: 12, totalElements: 0, totalPages: 0, last: true }) }));
  await page.route('**/api/v1/auth/logout', route => route.fulfill({ json: env(null) }));
  await page.goto('/favorites'); await expect(page.getByRole('alert')).toContainText('Chưa tải được tin đã lưu'); fail = false; await page.getByRole('button', { name: 'Thử lại', exact: true }).click(); await expect(page.getByText('Bạn chưa lưu tin đăng nào')).toBeVisible();
  await page.getByRole('button', { name: 'Tài khoản', exact: true }).click(); await page.getByRole('link', { name: 'Tài khoản của tôi', exact: true }).click(); await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click(); await expect(page.getByRole('link', { name: 'Đăng nhập', exact: true })).toBeVisible(); expect(await page.evaluate(() => localStorage.getItem('accessToken'))).toBeNull();
  await page.getByRole('link', { name: 'STU Marketplace — Trang chủ' }).click(); await expect(page.getByRole('searchbox')).toBeVisible();
});
test('expired session refreshes once and public seller still renders on failure', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('accessToken', 'old'); localStorage.setItem('refreshToken', 'old-refresh'); }); let refreshes = 0;
  await page.route('**/api/v1/users/me', route => route.fulfill({ status: 401, json: { success: false } }));
  await page.route('**/api/v1/auth/refresh', route => { refreshes++; return route.fulfill({ status: 401, json: { success: false } }); });
  await page.goto('/sellers/4'); await expect(page.getByText(seller.fullName)).toBeVisible(); await expect.poll(() => page.evaluate(() => localStorage.getItem('accessToken'))).toBeNull(); expect(refreshes).toBe(1);
  await page.goto('/favorites'); await expect(page.getByRole('link', { name: 'Đăng nhập', exact: true })).toBeVisible();
});
test('unverified seller is never badged as verified and seller errors retry independently', async ({ page }) => {
  let failed = true; await page.route('**/api/v1/users/4/public', route => failed ? route.fulfill({ status: 503, json: { success: false } }) : route.fulfill({ json: env({ ...seller, verificationStatus: 'PENDING' }) }));
  await page.goto('/listings/10'); await expect(page.getByRole('heading', { name: listing.title })).toBeVisible(); await expect(page.getByText('Chưa tải được người bán', { exact: true })).toBeVisible(); failed = false; await page.getByRole('button', { name: 'Tải lại người bán' }).click(); await expect(page.getByText('Chưa xác minh sinh viên')).toBeVisible(); await expect(page.getByText('Đã xác minh sinh viên', { exact: true })).toHaveCount(0);
});
test('detail invalid ID never calls a made-up API and safely renders hostile text', async ({ page }) => {
  const requests: string[] = []; page.on('request', request => { if (request.url().includes('/api/v1/listings/')) requests.push(request.url()); });
  await page.goto('/listings/not-an-id'); await expect(page.getByText('Đường dẫn tin đăng không hợp lệ.')).toBeVisible(); expect(requests).toEqual([]);
  await page.route('**/api/v1/listings/10', route => route.fulfill({ json: env({ ...listing, description: '<script>window.UNSAFE=true</script>' }) })); await page.goto('/listings/10'); await expect(page.getByText('<script>window.UNSAFE=true</script>')).toBeVisible(); expect(await page.evaluate(() => Object.hasOwn(window, 'UNSAFE'))).toBe(false);
});
test('mobile detail keyboard reaches seller above navigation and saved route is accessible', async ({ page }, info) => {
  await page.setViewportSize({ width: 375, height: 812 }); await page.goto('/listings/10');
  const sellerLink = page.getByRole('link', { name: 'Xem hồ sơ công khai', exact: true });
  await sellerLink.scrollIntoViewIfNeeded(); await sellerLink.focus();
  const box = (await sellerLink.boundingBox())!; const nav = page.getByRole('navigation', { name: 'Điều hướng trên điện thoại' }); const navBox = (await nav.boundingBox())!;
  expect(box.y + box.height).toBeLessThan(navBox.y); expect(box.y).toBeGreaterThanOrEqual((await page.locator('.site-header').boundingBox())!.height);
  await page.screenshot({ path: info.outputPath('detail-scrolled-375-MOCK.png') });
  await page.keyboard.press('Enter'); await expect(page).toHaveURL(/\/sellers\/4$/);
  await nav.getByRole('link', { name: 'Tin đã lưu', exact: true }).click(); await expect(page).toHaveURL(/\/favorites$/); await expect(nav.getByRole('link', { name: 'Tin đã lưu', exact: true })).toHaveAttribute('aria-current', 'page');
});
