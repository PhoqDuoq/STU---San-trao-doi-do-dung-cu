import { test, expect } from '@playwright/test';
import { performance } from 'node:perf_hooks';
const envelope = (data: unknown) => ({ success: true, code: 200, message: 'Fixture', data, timestamp: '2026-11-16' });
const category = { id: 1, parentId: null, name: 'Sách', slug: 'sach', isActive: true, createdAt: '2026-01-01' };
const listing = { id: 10, sellerId: 4, category, title: 'R2.1 fixture — không phải dữ liệu thật', description: 'Mô tả kiểm thử', price: 50000, itemCondition: 'USED', conditionPercent: 85, status: 'PUBLISHED', createdAt: '2026-11-01', publishedAt: '2026-11-02', images: [] };
const user = (id = 1) => ({ id, fullName: `Fixture user ${id}`, roles: ['STUDENT'], verificationStatus: 'PENDING', accountStatus: 'ACTIVE' });
const paged = (content: unknown[]) => ({ content, page: 0, size: 12, totalElements: content.length, totalPages: content.length ? 1 : 0, last: true });
test.beforeEach(async ({ page }) => {
  // Every API, including all writes, is intercepted. Never forwards to Backend.
  await page.route('**/api/**', route => route.fulfill({ status: 404, json: { success: false, message: 'Unmocked fixture endpoint' } }));
  await page.addInitScript(() => { localStorage.setItem('accessToken', 'fixture-A'); localStorage.setItem('refreshToken', 'fixture-refresh-A'); });
  await page.route('**/api/v1/categories', route => route.fulfill({ json: envelope([category]) }));
  await page.route('**/api/v1/listings?**', route => route.fulfill({ json: envelope(paged([listing])) }));
  await page.route('**/api/v1/listings/10', route => route.fulfill({ json: envelope(listing) }));
  await page.route('**/api/v1/users/4/public', route => route.fulfill({ json: envelope({ id: 4, fullName: 'Fixture seller', verificationStatus: 'PENDING', createdAt: '2026-01-01' }) }));
  await page.route('**/api/v1/users/me', route => route.fulfill({ json: envelope(user(route.request().headers().authorization === 'Bearer fixture-B' ? 2 : 1)) }));
});
test('VERIFIED_FIXTURE same-session save/remove synchronizes card, detail and favorites', async ({ page }) => {
  let saved = false; const writes: string[] = [];
  await page.route('**/api/v1/favorites/check/10', route => route.fulfill({ json: envelope({ favorited: saved }) }));
  await page.route('**/api/v1/favorites/my-favorites?**', route => route.fulfill({ json: envelope(paged(saved ? [{ id: 1, userId: 1, listingId: 10, createdAt: '2026-11-16' }] : [])) }));
  await page.route('**/api/v1/favorites', route => { saved = true; writes.push(route.request().method()); return route.fulfill({ status: 201, json: envelope({ id: 1, listingId: 10 }) }); });
  await page.route('**/api/v1/favorites/10', route => { saved = false; writes.push(route.request().method()); return route.fulfill({ json: envelope(null) }); });
  await page.goto('/listings'); const save = page.getByRole('button', { name: `Lưu ${listing.title}`, exact: true }); await expect(save).toBeEnabled(); await save.click();
  await expect(page.getByRole('button', { name: `Bỏ lưu ${listing.title}` })).toHaveAttribute('aria-pressed', 'true');
  await page.getByText(listing.title, { exact: true }).click(); await expect(page.getByRole('button', { name: `Bỏ lưu ${listing.title}` })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('link', { name: 'Tin đã lưu', exact: true }).first().click(); await expect(page.getByRole('article')).toHaveCount(1); await page.getByRole('button', { name: `Bỏ lưu ${listing.title}` }).click();
  await expect(page.getByText('Bạn chưa lưu tin đăng nào')).toBeVisible(); await page.getByRole('link', { name: 'Bắt đầu tìm kiếm', exact: true }).click();
  await expect(page.getByRole('button', { name: `Lưu ${listing.title}`, exact: true })).toHaveAttribute('aria-pressed', 'false'); expect(writes).toEqual(['POST', 'DELETE']);
});
test('VERIFIED_FIXTURE account B discards a delayed favorite check from account A', async ({ page }) => {
  let release!: () => void; let started = false; const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/v1/favorites/check/10', async route => {
    if (route.request().headers().authorization === 'Bearer fixture-A') { started = true; await gate; await route.fulfill({ json: envelope({ favorited: true }) }); }
    else await route.fulfill({ json: envelope({ favorited: false }) });
  });
  await page.goto('/listings/10'); await expect.poll(() => started).toBe(true);
  await page.evaluate(() => { localStorage.setItem('accessToken', 'fixture-B'); localStorage.setItem('refreshToken', 'fixture-refresh-B'); window.dispatchEvent(new StorageEvent('storage', { key: 'accessToken', oldValue: 'fixture-A', newValue: 'fixture-B' })); });
  const button = page.getByRole('button', { name: `Lưu ${listing.title}`, exact: true }); await expect(button).toBeEnabled(); release();
  await expect(button).toHaveAttribute('aria-pressed', 'false'); expect(await page.evaluate(() => JSON.parse(localStorage.getItem('user') || '{}').id)).toBe(2);
});
for (const scenario of ['hidden', 'deleted', 'not-public']) test(`VERIFIED_FIXTURE ${scenario} saved record stays visible without private data`, async ({ page }) => {
  await page.route('**/api/v1/favorites/my-favorites?**', route => route.fulfill({ json: envelope(paged([{ id: 1, userId: 1, listingId: 99, createdAt: '2026-11-16' }])) }));
  await page.route('**/api/v1/listings/99', route => route.fulfill({ status: 404, json: { success: false, message: 'Listing not found' } }));
  await page.route('**/api/v1/favorites/check/99', route => route.fulfill({ json: envelope({ favorited: true }) }));
  await page.goto('/favorites'); await expect(page.getByText('Tin #99 không còn hiển thị')).toBeVisible(); await expect(page.getByRole('button', { name: 'Bỏ lưu tin #99' })).toBeEnabled(); await expect(page.getByRole('button', { name: 'Tải lại', exact: true })).toBeVisible();
});
test('VERIFIED_FIXTURE forbidden favorite check does not refresh, write or log out', async ({ page }) => {
  const posts: string[] = []; page.on('request', request => { if (request.method() !== 'GET' && request.url().includes('/api/')) posts.push(request.url()); });
  await page.route('**/api/v1/favorites/check/10', route => route.fulfill({ status: 403, json: { success: false } }));
  await page.goto('/listings/10'); await expect(page.getByRole('button', { name: /Thử kiểm tra lại yêu thích/ })).toBeEnabled(); expect(posts).toEqual([]); expect(await page.evaluate(() => localStorage.getItem('accessToken'))).toBe('fixture-A');
});
test('REGRESSION R21-CACHE-001 membership reconciles heart', async ({ page }, info) => {
  let serverSaved = false;
  await page.route('**/api/v1/favorites/check/10', route => route.fulfill({ json: envelope({ favorited: serverSaved }) }));
  await page.route('**/api/v1/favorites/my-favorites?**', route => route.fulfill({ json: envelope(paged(serverSaved ? [{ id: 1, userId: 1, listingId: 10, createdAt: '2026-11-16' }] : [])) }));
  await page.goto('/listings'); await expect(page.getByRole('button', { name: `Lưu ${listing.title}`, exact: true })).toBeEnabled();
  serverSaved = true; // Models an external tab/client change, fixture only: no POST is sent.
  await page.getByRole('link', { name: 'Tin đã lưu', exact: true }).first().click(); await expect(page.getByRole('article')).toHaveCount(1);
  await expect(page.getByRole('button', { name: `Bỏ lưu ${listing.title}`, exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: info.outputPath('FIXED-membership-heart-MOCK.png') });
});
test('MEASUREMENT_FIXTURE hydrate blocks all cards behind slowest detail, then checks each favorite', async ({ page }, info) => {
  let release!: () => void; const gate = new Promise<void>(resolve => { release = resolve; }); let details = 0; let checks = 0;
  const records = Array.from({ length: 12 }, (_, i) => ({ id: i + 1, userId: 1, listingId: i + 10, createdAt: '2026-11-16' }));
  await page.route('**/api/v1/favorites/my-favorites?**', route => route.fulfill({ json: envelope(paged(records)) }));
  await page.route(/\/api\/v1\/listings\/\d+$/, async route => { details++; const id = Number(route.request().url().split('/').at(-1)); if (id === 21) await gate; await route.fulfill({ json: envelope({ ...listing, id }) }); });
  await page.route('**/api/v1/favorites/check/*', route => { checks++; return route.fulfill({ json: envelope({ favorited: true }) }); });
  const start = performance.now(); await page.goto('/favorites'); await expect.poll(() => details).toBe(12); const firstWaveMs = performance.now() - start;
  await expect(page.getByRole('article')).toHaveCount(0); await expect(page.getByText('Đang tải tin đã lưu…')).toBeVisible();
  release(); await expect(page.getByRole('article')).toHaveCount(12); expect(checks).toBe(0);
  await info.attach('hydrate-fixture-measurement', { body: JSON.stringify({ source: 'FIXTURE_NOT_BACKEND_BENCHMARK', details, checks, favoritesApiCalls: 1 + details + checks, firstWaveMs, completionMs: performance.now() - start, firstPaintBlockedBySlowDetail: true }), contentType: 'application/json' });
});

test('R2.2 external tab signal and focus revalidate hearts without writes', async ({ page }) => {
  let saved = false; let checks = 0; const writes: string[] = [];
  page.on('request', request => { if (request.url().includes('/api/') && request.method() !== 'GET') writes.push(request.method()); });
  await page.route('**/api/v1/favorites/check/10', route => { checks++; return route.fulfill({ json: envelope({ favorited: saved }) }); });
  await page.goto('/listings/10'); await expect(page.locator('.favorite-button')).toBeEnabled(); await expect(page.locator('.favorite-button')).toHaveAttribute('aria-pressed', 'false');
  saved = true;
  await page.evaluate(() => window.dispatchEvent(new StorageEvent('storage', { key: 'stu:favorites-changed', newValue: JSON.stringify({ userId: 1, nonce: 'fixture' }) })));
  await expect(page.locator('.favorite-button')).toHaveAttribute('aria-pressed', 'true'); await expect(page.locator('.favorite-button')).toBeEnabled();
  saved = false; await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page.locator('.favorite-button')).toHaveAttribute('aria-pressed', 'false'); await expect(page.locator('.favorite-button')).toBeEnabled(); expect(checks).toBe(3); expect(writes).toEqual([]);
});
