import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const envelope = (data: unknown) => ({ success: true, code: 200, message: 'Fixture only', data, timestamp: '2026-11-16' });
const category = { id: 1, name: 'Giáo trình', isActive: true };
const user = { id: 1, fullName: 'Sinh viên kiểm thử', roles: ['STUDENT'], verificationStatus: 'PENDING', accountStatus: 'ACTIVE' };
const initial = { id: 10, sellerId: 1, title: 'Giáo trình kiểm thử', description: 'Dữ liệu chỉ có trong fixture', category, price: 50000, itemCondition: 'USED', conditionPercent: 80, status: 'DRAFT', createdAt: '2026-11-16', publishedAt: null, images: [{ id: 3, storageKey: 'private-key', mimeType: 'image/jpeg', sortOrder: 0 }] };
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', route => route.fulfill({ status: 404, json: { success: false, message: 'Unmocked fixture' } }));
  await page.addInitScript(() => { localStorage.setItem('accessToken', 'fixture-demo'); localStorage.setItem('refreshToken', 'fixture-demo-refresh'); });
  await page.route('**/api/v1/users/me', route => route.fulfill({ json: envelope(user) }));
  await page.route('**/api/v1/categories', route => route.fulfill({ json: envelope([category]) }));
});
for (const width of [375, 1440]) test(`demo create edit manage ${width}px — all mutations mocked`, async ({ page }, info) => {
  await page.setViewportSize({ width, height: 900 });
  const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
  let listing = { ...initial }; const writes: { method: string; body: Record<string, unknown> }[] = [];
  await page.route('**/api/v1/listings/my-listings?**', route => route.fulfill({ json: envelope({ content: [listing], page: 0, size: 12, totalElements: 1, totalPages: 1, last: true }) }));
  await page.route('**/api/v1/listings', route => {
    const body = route.request().postDataJSON(); writes.push({ method: route.request().method(), body });
    listing = { ...listing, ...body, status: body.submitForReview ? 'PENDING_REVIEW' : 'DRAFT' };
    return route.fulfill({ status: 201, json: envelope(listing) });
  });
  await page.route('**/api/v1/listings/10', route => {
    if (route.request().method() === 'PUT') { const body = route.request().postDataJSON(); writes.push({ method: 'PUT', body }); listing = { ...listing, ...body }; }
    return route.fulfill({ json: envelope(listing) });
  });
  await page.route('**/api/v1/listings/10/submit-review', route => { writes.push({ method: route.request().method(), body: {} }); listing.status = 'PENDING_REVIEW'; return route.fulfill({ json: envelope(listing) }); });
  await page.goto('/listings/new'); await expect(page.getByRole('heading', { level: 1 })).toContainText('Đăng món đồ');
  await page.getByRole('button', { name: 'Xem lại thông tin' }).click(); await expect(page.getByRole('alert')).toBeVisible(); expect(writes).toHaveLength(0);
  await page.getByLabel('Danh mục *', { exact: true }).selectOption('1'); await page.getByLabel('Tên đồ dùng *').fill('Sách cho học kỳ mới'); await page.getByLabel('Giá mong muốn (VNĐ) *').fill('0'); await page.getByLabel('Mô tả *').fill('Sách còn tốt, ghi chú rõ tình trạng.');
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: info.outputPath(`create-${width}-FIXTURE.png`), fullPage: true });
  await page.getByRole('button', { name: 'Xem lại thông tin' }).click(); await expect(page.getByRole('dialog')).toBeVisible(); await page.getByRole('button', { name: 'Lưu nháp', exact: true }).click();
  await expect(page).toHaveURL(/my-listings/); await expect(page.getByRole('heading', { name: 'Sách cho học kỳ mới' })).toBeVisible();
  await page.getByRole('link', { name: 'Chỉnh sửa', exact: true }).click(); await page.getByLabel('Tên đồ dùng *').fill('Sách đã cập nhật');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: info.outputPath(`edit-${width}-FIXTURE.png`), fullPage: true });
  await page.getByRole('button', { name: 'Xem lại thông tin' }).click(); await page.getByRole('button', { name: 'Lưu thay đổi', exact: true }).click();
  await expect(page).toHaveURL(/my-listings/); await page.getByRole('button', { name: 'Gửi kiểm duyệt', exact: true }).click(); await page.getByRole('button', { name: 'Xác nhận', exact: true }).click();
  await expect(page.getByRole('article').getByText('Chờ kiểm duyệt', { exact: true })).toBeVisible(); expect(writes.map(write => write.method)).toEqual(['POST', 'PUT', 'POST']); expect(writes[1].body).not.toHaveProperty('images');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]); expect(errors).toEqual([]); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath(`my-listings-${width}-FIXTURE.png`), fullPage: true });
});
test('guest create route links to login and retains safe return', async ({ page }) => {
  await page.addInitScript(() => localStorage.clear()); await page.goto('/listings/new');
  await page.getByRole('link', { name: 'Đăng nhập', exact: true }).click(); await expect(page).toHaveURL(/login\?redirect=%2Flistings%2Fnew/);
});
test('owner status transitions require confirmation and reflect server result', async ({ page }) => {
  let listing = { ...initial, status: 'PUBLISHED', publishedAt: '2026-11-16' }; const statuses: string[] = [];
  await page.route('**/api/v1/listings/my-listings?**', route => route.fulfill({ json: envelope({ content: [listing], page: 0, size: 12, totalElements: 1, totalPages: 1, last: true }) }));
  await page.route('**/api/v1/listings/10/status', route => {
    expect(route.request().method()).toBe('PATCH'); const status = route.request().postDataJSON().status;
    statuses.push(status); listing = { ...listing, status }; return route.fulfill({ json: envelope(listing) });
  });
  await page.goto('/my-listings');
  for (const label of ['Ẩn tin', 'Hiện lại tin', 'Đánh dấu đã bán']) {
    await page.getByRole('button', { name: label, exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible(); await page.getByRole('button', { name: 'Xác nhận', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
  await expect(page.getByRole('article').getByText('Đã bán', { exact: true })).toBeVisible(); await expect(page.getByRole('link', { name: 'Chỉnh sửa', exact: true })).toHaveCount(0);
  expect(statuses).toEqual(['HIDDEN', 'PUBLISHED', 'SOLD']);
});
test('owner fetch error retries and edit rejects a different seller', async ({ page }) => {
  let available = false;
  await page.route('**/api/v1/listings/my-listings?**', route => available ? route.fulfill({ json: envelope({ content: [], page: 0, size: 12, totalElements: 0, totalPages: 0, last: true }) }) : route.fulfill({ status: 500, json: { success: false } }));
  await page.route('**/api/v1/listings/10', route => route.fulfill({ json: envelope({ ...initial, sellerId: 99 }) }));
  await page.goto('/my-listings'); await expect(page.getByRole('alert')).toBeVisible(); available = true; await page.getByRole('button', { name: 'Thử lại', exact: true }).click();
  await expect(page.getByText('Bạn chưa có tin đăng', { exact: true })).toBeVisible(); await page.goto('/listings/10/edit');
  await expect(page.getByRole('alert')).toContainText('Bạn chỉ có thể chỉnh sửa tin của mình.'); await expect(page.getByLabel('Tên đồ dùng *')).toHaveCount(0);
});
