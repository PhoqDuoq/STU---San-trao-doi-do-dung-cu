import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import type { Category, Listing } from '../src/shared/api';
const category: Category = { id: 1, parentId: null, name: 'Giáo trình và sách', slug: 'sach', isActive: true, createdAt: '2026-01-01T00:00:00' };
const categories = [category, { ...category, id: 2, name: 'Laptop và thiết bị', slug: 'laptop' }, { ...category, id: 3, name: 'Đồ dùng phòng trọ', slug: 'do-tro' }, { ...category, id: 4, name: 'Dụng cụ học tập', slug: 'hoc-tap' }, { ...category, id: 5, name: 'Thiết bị thí nghiệm', slug: 'thi-nghiem' }];
const listings: Listing[] = Array.from({ length: 24 }, (_, i) => ({ id: i + 1, sellerId: 1, category: categories[i % categories.length], title: `Tin kiểm thử ${i + 1} — đồ dùng sinh viên`, description: '', price: 50000 + i * 10000, itemCondition: 'USED', conditionPercent: 85, status: 'PUBLISHED', publishedAt: '2026-11-12T11:00:00', createdAt: '2026-11-12T11:00:00', images: [] }));
const envelope = (data: unknown) => ({ success: true, code: 200, message: 'Success', data, timestamp: '2026-11-16T10:00:00' });
test.beforeEach(async ({ page }) => {
  await page.route('**/api/v1/categories', route => route.fulfill({ json: envelope(categories) }));
  await page.route('**/api/v1/listings?**', route => { const params = new URL(route.request().url()).searchParams; const pageNumber = Number(params.get('page') || 0); return route.fulfill({ json: envelope({ content: pageNumber ? listings.slice(0, 6) : listings, page: pageNumber, size: 24, totalElements: 30, totalPages: 2, last: pageNumber === 1 }) }); });
});
for (const width of [375, 768, 1024, 1280, 1440, 1920]) {
  for (const path of ['/', '/listings']) test(`${path} fits ${width}px and passes axe`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 960 }); const consoleErrors: string[] = []; page.on('pageerror', error => consoleErrors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()); });
    await page.goto(path); await expect(page.getByTestId('product-card')).toHaveCount(24); await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const columns = await page.locator('.product-grid').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length);
    expect(columns).toBe(width === 375 ? 2 : width === 768 ? 3 : width === 1024 ? 4 : 6);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]); expect(consoleErrors).toEqual([]);
    await page.screenshot({ path: info.outputPath(`${path === '/' ? 'home' : 'discovery'}-${width}-MOCK.png`), fullPage: true });
  });
}
test('search, API filters, sort, pagination, list view and clear work', async ({ page }) => {
  await page.goto('/'); await page.getByRole('searchbox', { name: 'Tìm đồ dùng' }).fill('giáo trình'); await page.getByRole('button', { name: 'Tìm kiếm', exact: true }).click();
  await expect(page).toHaveURL(/keyword=/); await expect(page.getByTestId('product-card')).toHaveCount(24);
  await page.getByRole('combobox', { name: 'Lọc danh mục', exact: true }).selectOption('2'); await page.getByRole('combobox', { name: 'Lọc tình trạng', exact: true }).selectOption('USED');
  const request = page.waitForRequest(r => r.url().includes('/api/v1/listings?') && r.url().includes('sortBy=price') && r.url().includes('sortDir=ASC'));
  await page.getByRole('combobox', { name: 'Sắp xếp tin đăng' }).selectOption('price-asc'); const url = new URL((await request).url()); expect(url.searchParams.get('categoryId')).toBe('2'); expect(url.searchParams.get('condition')).toBe('USED'); expect(url.searchParams.get('status')).toBe('PUBLISHED');
  await expect(page.getByTestId('product-card')).toHaveCount(24); await page.getByRole('button', { name: 'Dạng danh sách' }).click(); await expect(page.locator('.product-list')).toBeVisible();
  await page.getByRole('button', { name: 'Trang sau' }).click(); await expect(page.getByTestId('product-card')).toHaveCount(6); await expect(page).toHaveURL(/page=1/);
  await page.getByRole('link', { name: 'Xóa bộ lọc' }).click(); await expect(page).not.toHaveURL(/categoryId|condition|keyword|page=/);
});
test('mobile filter validates range, applies real request params, Escape returns focus', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 }); await page.goto('/listings'); await expect(page.getByTestId('product-card')).toHaveCount(24);
  const trigger = page.getByRole('button', { name: 'Bộ lọc', exact: true }); await trigger.click();
  await page.getByLabel('Giá thấp nhất').fill('100000'); await page.getByLabel('Giá cao nhất').fill('50000'); await page.getByText('Áp dụng bộ lọc').click(); await expect(page.getByRole('alert')).toContainText('Giá thấp nhất');
  await page.getByLabel('Giá cao nhất').fill('500000'); await page.getByText('Áp dụng bộ lọc').click(); await expect(page).toHaveURL(/minPrice=100000/); await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Bộ lọc (1)' }).click(); expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]); await page.keyboard.press('Escape'); await expect(page.getByRole('button', { name: 'Bộ lọc (1)' })).toBeFocused();
});
for (const status of [401, 403, 404, 500]) test(`HTTP ${status} has honest error and retry`, async ({ page }) => {
  let failing = true; await page.route('**/api/v1/listings?**', route => failing ? route.fulfill({ status, json: { message: 'test error' } }) : route.fulfill({ json: envelope({ content: [], page: 0, size: 24, totalElements: 0, totalPages: 0, last: true }) }));
  await page.goto('/listings'); await expect(page.getByRole('alert')).toContainText('Chưa tải được tin đăng'); failing = false; await page.getByRole('button', { name: 'Thử lại' }).click(); await expect(page.getByText('Chưa có tin phù hợp')).toBeVisible();
});
test('loading and network failure recover without timeout or fake records', async ({ page }) => {
  let release!: () => void; const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/v1/listings?**', async route => { await gate; await route.abort('failed'); });
  await page.goto('/listings'); await expect(page.getByRole('status', { name: 'Đang tải tin đăng' })).toBeVisible(); release(); await expect(page.getByRole('alert')).toContainText('Không kết nối được máy chủ');
});
test('anonymous discovery performs only public GET without creating a session', async ({ page }) => {
  const requests: string[] = []; 
  page.on('request', request => { if (request.url().includes('/api/')) { requests.push(request.method() + ' ' + request.url()); expect(request.headers().authorization).toBeUndefined(); } });
  await page.goto('/'); await expect(page.getByTestId('product-card')).toHaveCount(24); await page.getByRole('link', { name: 'Xem tất cả', exact: true }).click(); await expect(page.getByTestId('product-card')).toHaveCount(24);
  expect(await page.evaluate(() => [localStorage.getItem('accessToken'), localStorage.getItem('refreshToken'), localStorage.getItem('user')])).toEqual([null, null, null]);
  expect(requests.every(r => r.startsWith('GET '))).toBe(true); expect(requests.some(r => r.includes('/auth/'))).toBe(false);
});
test('category menu keyboard and pending destinations explain current scope', async ({ page }) => {
  await page.goto('/'); const trigger = page.getByRole('button', { name: 'Danh mục', exact: true }); await trigger.click(); await expect(page.getByRole('navigation', { name: 'Tất cả danh mục' })).toBeVisible(); await page.keyboard.press('Escape'); await expect(trigger).toBeFocused();
  await page.route('**/api/v1/listings/1', route => route.fulfill({ json: envelope(listings[0]) })); await page.route('**/api/v1/users/1/public', route => route.fulfill({ json: envelope({ id: 1, fullName: 'Seller fixture', verificationStatus: 'PENDING', createdAt: '2026-01-01' }) })); await page.getByText(listings[0].title).click(); await expect(page.getByRole('heading', { level: 1 })).toHaveText(listings[0].title);
});
test('reduced motion keeps small screen usable', async ({ page }) => { await page.setViewportSize({ width: 375, height: 812 }); await page.emulateMedia({ reducedMotion: 'reduce' }); await page.goto('/listings'); await expect(page.getByTestId('product-card')).toHaveCount(24); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); });

for (const width of [375, 768, 1024, 1280, 1440, 1920]) {
  for (const count of [1, 3, 6, 12, 24]) {
    for (const path of ['/', '/listings']) test(`${path} density ${count} records at ${width}px`, async ({ page }) => {
      await page.route('**/api/v1/listings?**', route => route.fulfill({ json: envelope({ content: listings.slice(0, count), page: 0, size: 24, totalElements: count, totalPages: 1, last: true }) }));
      await page.setViewportSize({ width, height: 960 }); await page.goto(path);
      await expect(page.getByTestId('product-card')).toHaveCount(count);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const media = await page.locator('.product-media').first().boundingBox();
      expect(media!.width).toBeGreaterThanOrEqual(125); expect(media!.width).toBeLessThanOrEqual(300);
      expect(Math.abs(media!.width - media!.height)).toBeLessThan(2);
      if (count <= 3) await expect(page.getByRole('note', { name: 'Mua bán tại trường' })).toBeVisible();
      else await expect(page.locator('.buying-guide')).toHaveCount(0);
    });
  }
}
test('mobile scroll samples start middle end and footer above fixed navigation; drawer clears navigation', async ({ page }, info) => {
  await page.setViewportSize({ width: 375, height: 812 }); await page.goto('/listings'); await expect(page.getByTestId('product-card')).toHaveCount(24);
  const nav = page.getByRole('navigation', { name: 'Điều hướng trên điện thoại' }); const header = page.locator('.site-header');
  for (const index of [0, 11, 23]) {
    const title = page.getByTestId('product-card').nth(index).locator('.product-title');
    await title.scrollIntoViewIfNeeded(); await title.focus();
    const box = (await title.boundingBox())!; const navBox = (await nav.boundingBox())!; const headerBox = (await header.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(headerBox.y + headerBox.height); expect(box.y + box.height).toBeLessThan(navBox.y);
    await page.screenshot({ path: info.outputPath(`scroll-card-${index + 1}-MOCK.png`) });
  }
  await page.mouse.wheel(0, 10000); await page.locator('.footer-bottom').scrollIntoViewIfNeeded();
  const footer = (await page.locator('.footer-bottom').boundingBox())!; const navBox = (await nav.boundingBox())!;
  expect(footer.y + footer.height).toBeLessThanOrEqual(navBox.y);
  await page.screenshot({ path: info.outputPath('footer-scroll-MOCK.png') });
  // Search remains reachable in the sticky header while scrolled, and brings us back to results.
  await page.getByRole('searchbox').fill('sách'); await page.getByRole('button', { name: 'Tìm kiếm', exact: true }).click();
  await page.getByRole('button', { name: 'Bộ lọc', exact: true }).click(); const dialog = page.getByRole('dialog');
  await page.getByRole('button', { name: 'Áp dụng bộ lọc' }).scrollIntoViewIfNeeded();
  expect((await dialog.boundingBox())!.y + (await dialog.boundingBox())!.height).toBeLessThanOrEqual(812);
  await expect(dialog).toBeVisible(); await page.keyboard.press('Escape'); await expect(page.getByRole('button', { name: 'Bộ lọc', exact: true })).toBeFocused();
});
test('safe area clearance is reserved and card focus is not clipped', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 }); await page.goto('/'); await expect(page.getByTestId('product-card')).toHaveCount(24);
  await page.addStyleTag({ content: ':root { --safe-bottom: 34px; }' });
  expect(await page.locator('body').evaluate(el => parseFloat(getComputedStyle(el).paddingBottom))).toBe(102);
  expect(await page.locator('.mobile-nav').evaluate(el => el.getBoundingClientRect().height)).toBe(102);
  const link = page.getByTestId('product-card').first().locator('.product-media a'); await link.scrollIntoViewIfNeeded(); await link.focus();
  expect(await link.evaluate(el => getComputedStyle(el).outlineStyle)).toBe('solid');
  expect(await page.locator('.product-media').first().evaluate(el => getComputedStyle(el).overflow)).toBe('visible');
});

test.describe('touch viewport', () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });
  test('category rail swipes horizontally without moving the document; drawer remains operable', async ({ page }) => {
    await page.goto('/listings'); await expect(page.getByTestId('product-card')).toHaveCount(24);
    const rail = page.getByRole('navigation', { name: 'Danh mục đồ dùng' });
    const box = (await rail.boundingBox())!;
    const session = await page.context().newCDPSession(page);
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 320, y: box.y + 44 }] });
    for (let x = 300; x >= 80; x -= 20) await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: box.y + 44 }] });
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect.poll(() => rail.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
    expect(await page.evaluate(() => window.scrollX)).toBe(0);
    await page.getByRole('button', { name: 'Bộ lọc', exact: true }).tap();
    await expect(page.getByRole('dialog')).toBeVisible(); await page.getByRole('button', { name: 'Đóng', exact: true }).tap();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
});
