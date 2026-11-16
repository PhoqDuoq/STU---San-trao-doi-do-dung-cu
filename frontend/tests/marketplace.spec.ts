import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir, writeFile } from 'node:fs/promises';
const evidence = '../docs/evidence/batch2';
const category = { id: 1, parentId: null, name: 'Giáo trình và sách', isActive: true };
const items = Array.from({ length: 16 }, (_, i) => ({ id: i + 1, sellerId: 4, title: `Giáo trình thực hành dành cho sinh viên ${i + 1}`, price: 45000 + i * 1000, category, itemCondition: 'USED', conditionPercent: 90, createdAt: '2026-11-15T09:00:00', publishedAt: null, images: [{ storageKey: 'private/sample.jpg' }] }));
// Test-only transport fixtures. No fixture is imported by application code.
async function setup(page: Page, mode: 'data' | 'empty' | 'error' = 'data') {
  await page.route('http://localhost:8080/**', async route => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/categories')) return route.fulfill({ json: { success: true, data: [category, { ...category, id: 2, parentId: 1, name: 'Sách kỹ thuật' }] } });
    if (url.pathname.endsWith('/listings')) {
      if (mode === 'error') return route.fulfill({ status: 503, json: { success: false } });
      const pageIndex = Number(url.searchParams.get('page') || 0);
      return route.fulfill({ json: { success: true, data: { content: mode === 'empty' ? [] : items, page: pageIndex, size: 16, totalElements: mode === 'empty' ? 0 : 32, totalPages: mode === 'empty' ? 0 : 2, last: pageIndex === 1 } } });
    }
    return route.fulfill({ status: 401, json: { success: false } });
  });
}
test.beforeAll(async () => { await mkdir(evidence, { recursive: true }); });
for (const width of [375, 768, 1024, 1440]) {
  test(`home/discovery responsive and axe ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 950 }); await setup(page);
    const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
    for (const path of ['/', '/listings']) {
      await page.goto(path); await expect(page.getByRole('heading', { name: items[0].title, exact: true })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const name = `${path === '/' ? 'home' : 'discovery'}-${width}`;
      await page.screenshot({ path: `${evidence}/${name}.png`, fullPage: true });
      const audit = await new AxeBuilder({ page }).analyze();
      await writeFile(`${evidence}/${name}-axe.json`, JSON.stringify({ violations: audit.violations, incomplete: audit.incomplete }, null, 2));
      expect(audit.violations).toEqual([]);
    }
    expect(errors).toEqual([]);
  });
}
test('search, filter, sort, pagination and browser back reach API', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 950 }); await setup(page); await page.goto('/listings');
  await page.getByRole('searchbox', { name: 'Tìm đồ dùng' }).fill('Arduino');
  const search = page.waitForRequest(r => new URL(r.url()).searchParams.get('keyword') === 'Arduino');
  await page.getByRole('button', { name: 'Tìm', exact: true }).click(); await search;
  await page.getByLabel('Giá từ', { exact: true }).fill('10000'); await page.getByLabel('Giá đến', { exact: true }).fill('5000');
  await page.getByRole('button', { name: 'Áp dụng bộ lọc' }).click(); await expect(page.getByText('Giá tối đa phải lớn hơn hoặc bằng giá tối thiểu.')).toBeVisible();
  await page.getByLabel('Giá đến', { exact: true }).fill('100000'); await page.getByLabel('Tình trạng', { exact: true }).selectOption('USED');
  const filter = page.waitForRequest(r => new URL(r.url()).searchParams.get('minPrice') === '10000');
  await page.getByRole('button', { name: 'Áp dụng bộ lọc' }).click(); expect(new URL((await filter).url()).searchParams.get('condition')).toBe('USED');
  const sorted = page.waitForRequest(r => new URL(r.url()).searchParams.get('sortBy') === 'price'); await page.getByLabel('Sắp xếp').selectOption('priceAsc'); await sorted;
  await page.getByRole('button', { name: 'Trang sau' }).click(); await expect(page).toHaveURL(/page=1/);
  await page.goBack(); await expect(page).not.toHaveURL(/page=1/);
});
test('mobile drawer keyboard Escape and empty/error states', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 850 }); await setup(page, 'empty'); await page.goto('/listings');
  await expect(page.getByRole('heading', { name: 'Chưa tìm thấy đồ dùng' })).toBeVisible();
  const trigger = page.getByRole('button', { name: 'Bộ lọc', exact: true }); await trigger.click(); await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape'); await expect(page.getByRole('dialog')).not.toBeVisible(); await expect(trigger).toBeFocused();
  await setup(page, 'error'); await page.reload(); await expect(page.getByRole('heading', { name: 'Không tải được tin đăng' })).toBeVisible();
  await setup(page); await page.getByRole('button', { name: 'Thử lại' }).click(); await expect(page.getByRole('heading', { name: items[0].title, exact: true })).toBeVisible();
});

test('loading, category failure and independent listing results', async ({ page }) => {
  await setup(page);
  let release: () => void = () => {};
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/v1/listings?**', async route => {
    await gate;
    await route.fulfill({ json: { success: true, data: { content: items, page: 0, size: 16, totalElements: 16, totalPages: 1, last: true } } });
  });
  await page.route('**/api/v1/categories', route => route.fulfill({ status: 503, json: { success: false } }));
  await page.goto('/listings');
  await expect(page.getByText('Đang tìm đồ dùng…')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Kết quả tin đăng' })).toHaveAttribute('aria-busy', 'true');
  await expect(page.getByRole('heading', { name: 'Không tải được danh mục' })).toBeVisible();
  release();
  await expect(page.getByRole('heading', { name: items[0].title, exact: true })).toBeVisible();
});

test('marketplace reflows with enlarged text and reduced motion', async ({ page }) => {
  await setup(page); await page.setViewportSize({ width: 375, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/listings?keyword=gi%C3%A1o%20tr%C3%ACnh&condition=USED');
  await expect(page.getByRole('heading', { name: items[0].title, exact: true })).toBeVisible();
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: `${evidence}/discovery-zoom200.png`, fullPage: true });
});
