import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { writeFile } from 'node:fs/promises';

const accessibilityRuns: { name: string; scope: string; violations: number; passes: number; incomplete: number; engine: string }[] = [];
test.afterAll(async () => {
  await writeFile('../docs/evidence/batch1/accessibility.json', JSON.stringify({
    note: 'Automated axe audit of shared fixture and redesigned layout chrome; legacy page interiors excluded.',
    runs: accessibilityRuns,
  }, null, 2) + '\n');
});

const profile = { id: 42, email: 'fixture@example.test', studentCode: 'TEST042', fullName: 'Tài khoản kiểm thử', phone: null, avatarUrl: null, roles: ['ROLE_STUDENT'], verificationStatus: 'PENDING', accountStatus: 'ACTIVE', verifiedAt: null, createdAt: '2026-11-15T08:00:00' };
async function mockApi(page: Page, role = 'ROLE_STUDENT') {
  await page.route('http://localhost:8080/**', async (route) => {
    const url = new URL(route.request().url());
    // Search returns PagedResponse, unlike categories/verifications (plain lists).
    const data = url.pathname.endsWith('/users/me') ? { ...profile, roles: [role] }
      : url.pathname === '/api/v1/listings' ? {
        content: [], page: Number(url.searchParams.get('page') || 0),
        size: Number(url.searchParams.get('size') || 20),
        totalElements: 0, totalPages: 0, last: true,
      } : [];
    await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ success: true, code: 200, data, message: 'Fixture', timestamp: '2026-11-15T01:00:00Z' }) });
  });
  // Existing homepage sample images are outside this batch; no external requests in tests.
  await page.route('https://images.unsplash.com/**', (route) => route.abort());
}
async function seedSession(page: Page, role: string) {
  await page.addInitScript(({ user, role }) => {
    localStorage.setItem('accessToken', 'fixture-access'); localStorage.setItem('refreshToken', 'fixture-refresh');
    localStorage.setItem('user', JSON.stringify({ ...user, roles: [role] }));
  }, { user: profile, role });
}
async function noHorizontalOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}
for (const width of [375, 768, 1024, 1440]) {
  test(`shared components responsive and axe at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/tests/fixtures/ui.html');
    await page.getByRole('heading', { level: 1 }).waitFor();
    await page.evaluate(() => document.fonts.ready);
    await noHorizontalOverflow(page);
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    accessibilityRuns.push({ name: `ui-${width}`, scope: 'Full shared-component fixture', violations: results.violations.length, passes: results.passes.length, incomplete: results.incomplete.length, engine: `${results.testEngine.name} ${results.testEngine.version}` });
    expect(results.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) }))).toEqual([]);
    expect(await page.locator('body').evaluate((body) => getComputedStyle(body).fontFamily)).toContain('Be Vietnam Pro');
    await page.screenshot({ path: `../docs/evidence/batch1/ui-${width}.png`, fullPage: true });
  });
  for (const layout of ['auth', 'student', 'moderator', 'admin'] as const) {
    test(`${layout} layout fits ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 1000 });
      const role = layout === 'admin' ? 'ROLE_ADMIN' : layout === 'moderator' ? 'ROLE_MODERATOR' : 'ROLE_STUDENT';
      await mockApi(page, role);
      if (layout === 'moderator' || layout === 'admin') await seedSession(page, role);
      const path = layout === 'auth' ? '/login' : layout === 'student' ? '/' : layout === 'moderator' ? '/moderator/listings' : '/admin/categories';
      await page.goto(path);
      await page.getByRole('main').waitFor();
      await page.evaluate(() => document.fonts.ready);
      await noHorizontalOverflow(page);
      const axe = new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']);
      // Page interiors remain legacy JSX; audit new layout chrome separately.
      if (layout === 'auth') axe.include('header').include('aside').include('footer');
      else axe.include('header').include('aside').include('footer');
      const results = await axe.analyze();
      accessibilityRuns.push({ name: `${layout}-${width}`, scope: 'New header/aside/footer only', violations: results.violations.length, passes: results.passes.length, incomplete: results.incomplete.length, engine: `${results.testEngine.name} ${results.testEngine.version}` });
      expect(results.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) }))).toEqual([]);
      if (layout === 'auth') {
        const passwordToggle = page.getByRole('button', { name: 'Hiện mật khẩu' });
        await page.locator('input[name="password"]').focus(); await page.keyboard.press('Tab');
        await expect(passwordToggle).toBeFocused();
        expect(await passwordToggle.evaluate((node) => getComputedStyle(node).outlineStyle)).not.toBe('none');
        await passwordToggle.click(); await expect(page.locator('input[name="password"]')).toHaveAttribute('type', 'text');
        await page.getByRole('button', { name: 'Ẩn mật khẩu' }).click();
      }
      if ((layout === 'admin' || layout === 'moderator') && width < 1024) {
        const trigger = page.getByRole('button', { name: 'Mở menu điều hướng' });
        await trigger.click(); await expect(page.getByRole('dialog')).toBeVisible();
        await page.keyboard.press('Escape'); await expect(trigger).toBeFocused();
      }
      await page.screenshot({ path: `../docs/evidence/batch1/${layout}-${width}.png`, fullPage: true });
    });
  }
}
test('keyboard, focus, overlays, tabs, pagination, toast and reduced motion in a real browser', async ({ page }) => {
  await page.goto('/tests/fixtures/ui.html');
  const input = page.getByLabel('Tiêu đề đồ dùng'); await input.focus();
  expect(await input.evaluate((node) => getComputedStyle(node).outlineStyle)).not.toBe('none');
  for (const kind of ['dialog', 'drawer']) {
    const trigger = page.getByRole('button', { name: `Mở ${kind}` }); await trigger.click();
    const dialog = page.getByRole('dialog'); await expect(dialog).toBeVisible();
    for (let index = 0; index < 6; index++) {
      await page.keyboard.press('Tab');
      expect(await dialog.evaluate((node) => node.contains(document.activeElement))).toBe(true);
    }
    await page.keyboard.press('Escape'); await expect(trigger).toBeFocused();
  }
  await page.getByRole('tab', { name: 'Tin đăng' }).focus(); await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Hướng dẫn' })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('button', { name: 'Trang sau' }).click(); await expect(page.getByText('Trang 2 / 3')).toBeVisible();
  await page.getByRole('button', { name: 'Hiện toast' }).click(); await expect(page.getByRole('status').filter({ hasText: 'Đã lưu thông tin kiểm thử' })).toBeVisible();
  await page.getByRole('button', { name: 'Đóng thông báo' }).click();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const spinner = page.locator('[role="status"] svg');
  expect(await spinner.evaluate((node) => getComputedStyle(node).animationName)).toBe('none');
});
test('pending student session restores, staff routes deny access, logout returns to login', async ({ page }) => {
  await mockApi(page); await seedSession(page, 'ROLE_STUDENT');
  await page.goto('/profile'); await expect(page.getByRole('heading', { name: /Xác/ })).toBeVisible();
  await page.goto('/admin'); await expect(page.getByText(/không có vai trò phù hợp/)).toBeVisible();
  await page.goto('/moderator'); await expect(page.getByText(/không có vai trò phù hợp/)).toBeVisible();
  await page.goto('/'); await page.getByRole('button', { name: 'Mở menu tài khoản' }).click();
  await page.getByRole('button', { name: 'Đăng xuất' }).click();
  await expect(page).toHaveURL(/\/login$/);
  expect(await page.evaluate(() => ['accessToken', 'refreshToken', 'user'].map((key) => localStorage.getItem(key)))).toEqual([null, null, null]);
});
test('small landscape and enlarged text reflow', async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 375 }); await page.goto('/tests/fixtures/ui.html');
  await page.getByRole('heading', { level: 1 }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  await noHorizontalOverflow(page);
  await page.getByRole('button', { name: 'Mở dialog' }).click();
  const dialog = page.getByRole('dialog');
  const bounds = await dialog.boundingBox(); expect(bounds).not.toBeNull();
  if (bounds) { expect(bounds.y).toBeGreaterThanOrEqual(0); expect(bounds.y + bounds.height).toBeLessThanOrEqual(375); }
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await page.setViewportSize({ width: 375, height: 900 });
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
  await page.getByRole('heading', { level: 1 }).scrollIntoViewIfNeeded();
  await page.evaluate(() => document.fonts.ready);
  await noHorizontalOverflow(page);
  await page.screenshot({ path: '../docs/evidence/batch1/ui-zoom200.png', fullPage: true });
});
