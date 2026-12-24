import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const env = (data: unknown) => ({ success: true, data, code: 200, message: 'OK' });
const user = { id: 8, fullName: 'Sinh viên kiểm thử', email: 'test@stu.edu.vn', studentCode: 'TEST008', phone: '0901234567', roles: ['STUDENT'], accountStatus: 'ACTIVE', verificationStatus: 'VERIFIED' };
const category = { id: 1, parentId: null, name: 'Giáo trình', slug: 'giao-trinh', isActive: true };
const listing = { id: 10, sellerId: 4, category, title: 'Giáo trình kỹ thuật STU', description: 'Giáo trình còn đủ trang.', price: 85000, itemCondition: 'USED', conditionPercent: 85, status: 'PUBLISHED', createdAt: '2026-11-01T09:00:00', publishedAt: '2026-11-02T09:00:00', images: [] };
const message = { id: 1, conversationId: 7, senderId: 4, messageType: 'TEXT', content: 'Sách vẫn còn bạn nhé', isRead: false, createdAt: '2026-11-16T10:00:00' };
const conversation = { id: 7, listingId: 10, buyerId: 8, sellerId: 4, lastMessage: message, lastMessageAt: message.createdAt, createdAt: message.createdAt, unreadCount: 1 };
const paged = (content: unknown[]) => ({ content, page: 0, size: 50, totalElements: content.length, totalPages: 1, last: true });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('accessToken', 'fixture-token'); localStorage.setItem('refreshToken', 'fixture-refresh'); });
  await page.route('**/api/**', route => route.fulfill({ status: 404, json: { success: false } }));
  await page.route('**/api/v1/categories', route => route.fulfill({ json: env([category]) }));
  await page.route('**/api/v1/users/me', route => route.fulfill({ json: env(user) }));
  await page.route('**/api/v1/users/4/public', route => route.fulfill({ json: env({ id: 4, fullName: 'Người bán STU', verificationStatus: 'VERIFIED', createdAt: '2026-01-01' }) }));
  await page.route('**/api/v1/listings?**', route => route.fulfill({ json: env(paged(Array.from({ length: 12 }, (_, i) => ({ ...listing, id: i + 10 })))) }));
  await page.route('**/api/v1/listings/10', route => route.fulfill({ json: env(listing) }));
  await page.route('**/api/v1/favorites/check/*', route => route.fulfill({ json: env({ favorited: false }) }));
  await page.route('**/api/v1/conversations/my-conversations?**', route => route.fulfill({ json: env(paged([conversation])) }));
  await page.route('**/api/v1/conversations/7', route => route.fulfill({ json: env(conversation) }));
  await page.route('**/api/v1/conversations/7/messages?**', route => route.fulfill({ json: env(paged([message])) }));
  await page.route('**/api/v1/conversations/7/read', route => route.fulfill({ json: env(null) }));
});
for (const width of [375, 768, 1024, 1440, 1920]) for (const path of ['/', '/listings', '/listings/10', '/chat/7', '/account/profile', '/safety']) test(`reference layout ${path} ${width}`, async ({ page }, info) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.setViewportSize({ width, height: 960 }); await page.goto(path);
  if (path === '/chat/7') await expect(page.getByRole('log').getByText(message.content, { exact: true })).toBeVisible();
  else if (path === '/account/profile') await expect(page.getByRole('textbox', { name: /^Họ và tên/ })).toHaveValue(user.fullName);
  else if (path === '/safety') { await expect(page.getByRole('heading', { name: 'Hẹn gặp và trao đổi an toàn', exact: true })).toBeVisible(); await page.getByText('Nên hẹn gặp ở đâu?', { exact: true }).click(); await expect(page.getByText('Chọn nơi công cộng, có người qua lại tại trường.', { exact: false })).toBeVisible(); }
  else if (path === '/listings/10') await expect(page.getByRole('heading', { name: listing.title })).toBeVisible();
  else await expect(page.getByTestId('product-card')).toHaveCount(12);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  // Chờ hiệu ứng trồi lên chạy xong, nếu không axe đo độ tương phản lúc chữ còn mờ.
  await page.evaluate(() => Promise.all(document.getAnimations().filter(a => a.effect?.getComputedTiming().iterations !== Infinity).map(a => a.finished.catch(() => undefined))));
  const violations = (await new AxeBuilder({ page }).analyze()).violations;
  expect(violations).toEqual([]); expect(errors).toEqual([]);
  await page.screenshot({ path: info.outputPath(`reference-${path.replaceAll('/', '-') || 'home'}-${width}-FIXTURE.png`), fullPage: true });
});
test('opens chat from listing, sends server-confirmed text and preserves failed drafts', async ({ page }) => {
  let sent = 0;
  await page.route('**/api/v1/conversations', async route => { expect(route.request().postDataJSON()).toEqual({ listingId: 10, sellerId: 4 }); await route.fulfill({ json: env(conversation) }); });
  await page.route('**/api/v1/conversations/7/messages', async route => {
    sent++; const payload = route.request().postDataJSON(); expect(payload.messageType).toBe('TEXT');
    if (sent === 1) await route.fulfill({ json: env({ ...message, id: 2, senderId: 8, content: payload.content, isRead: false }) });
    else await route.fulfill({ status: 500, json: { success: false } });
  });
  await page.goto('/listings/10'); await page.getByRole('button', { name: 'Chat với người bán' }).click(); await expect(page).toHaveURL(/\/chat\/7$/);
  await page.getByLabel('Nhập tin nhắn', { exact: true }).fill('Mình muốn xem sách'); await page.getByRole('button', { name: 'Gửi', exact: true }).click();
  await expect(page.getByText('Mình muốn xem sách', { exact: true })).toBeVisible(); await expect(page.getByLabel('Nhập tin nhắn', { exact: true })).toHaveValue('');
  await page.getByLabel('Nhập tin nhắn', { exact: true }).fill('Hẹn ở trường nhé'); await page.getByRole('button', { name: 'Gửi', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Nội dung được giữ lại'); await expect(page.getByLabel('Nhập tin nhắn', { exact: true })).toHaveValue('Hẹn ở trường nhé'); expect(sent).toBe(2);
});
test('profile writes only supported fields and confirms only successful save', async ({ page }) => {
  let payload: unknown;
  await page.route('**/api/v1/users/me', async route => { if (route.request().method() === 'PUT') payload = route.request().postDataJSON(); await route.fulfill({ json: env(user) }); });
  await page.goto('/account/profile'); await page.getByRole('textbox', { name: /^Họ và tên/ }).fill('Tên mới');
  await page.getByRole('button', { name: 'Lưu thay đổi' }).click(); await expect(page.getByRole('status')).toContainText('Đã lưu hồ sơ.'); expect(payload).toEqual({ fullName: 'Tên mới', phone: '0901234567', faculty: '', bio: '' });
});
test('mobile chat back returns to conversation list', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 }); await page.goto('/chat/7'); await expect(page.getByRole('log').getByText(message.content, { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Quay lại danh sách chat' }).click(); await expect(page.getByRole('heading', { name: 'Trò chuyện', exact: true })).toBeVisible(); await expect(page.getByRole('link', { name: /Người bán STU.*Giáo trình kỹ thuật STU/ })).toBeVisible();
});
test('account menu opens by keyboard, closes with Escape and navigates to profile', async ({ page }) => {
  await page.goto('/listings'); const trigger = page.getByRole('button', { name: 'Tài khoản', exact: true });
  await trigger.focus(); await page.keyboard.press('Enter'); await expect(page.getByRole('navigation', { name: 'Tiện ích tài khoản' })).toBeVisible();
  await page.keyboard.press('Escape'); await expect(trigger).toBeFocused(); await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await trigger.click(); await page.getByRole('link', { name: 'Cài đặt tài khoản', exact: true }).click(); await expect(page).toHaveURL(/\/account\/profile\?tab=account$/);
});
for (const width of [375, 1440]) test(`emoji, image and file in chat ${width}`, async ({ page }, info) => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  const image = { ...message, id: 2, messageType: 'IMAGE', content: 'ban-hoc.png', createdAt: '2026-11-16T10:01:00' };
  const sent = { ...message, id: 3, senderId: 8, messageType: 'FILE', content: 'de-cuong.pdf', createdAt: '2026-11-16T10:02:00' };
  let uploads = 0;
  await page.route('**/api/v1/conversations/7/messages?**', route => route.fulfill({ json: env(paged([message, image, ...(uploads ? [sent] : [])])) }));
  await page.route('**/api/v1/conversations/7/messages/*/attachment', route => route.fulfill({ contentType: 'image/png', body: png }));
  await page.route('**/api/v1/conversations/7/attachments', route => { uploads++; expect(route.request().headers()['content-type']).toContain('multipart/form-data; boundary='); return route.fulfill({ status: 201, json: env(sent) }); });
  await page.setViewportSize({ width, height: 800 }); await page.goto('/chat/7');
  const photo = page.getByRole('img', { name: 'ban-hoc.png' });
  await expect(photo).toBeVisible(); expect(await photo.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(1);
  const box = page.getByRole('textbox', { name: 'Nhập tin nhắn' });
  await box.fill('Chào bạn'); await box.press('Home');
  await page.getByRole('button', { name: 'Biểu tượng cảm xúc' }).click(); await page.getByRole('button', { name: '👋' }).click();
  await expect(box).toHaveValue('👋Chào bạn');
  const chooser = page.waitForEvent('filechooser'); await page.getByRole('button', { name: 'Gửi ảnh' }).click();
  await (await chooser).setFiles({ name: 'anh-moi.png', mimeType: 'image/png', buffer: png });
  await expect(page.locator('.chat-pending img')).toBeVisible();
  await page.getByRole('button', { name: 'Biểu tượng cảm xúc' }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath(`chat-files-${width}.png`) });
  await page.keyboard.press('Escape'); await expect(page.locator('.emoji-panel')).toHaveCount(0);
  await page.getByRole('button', { name: 'Bỏ tệp đã chọn' }).click(); await box.fill('');
  const files = page.waitForEvent('filechooser'); await page.getByRole('button', { name: 'Đính kèm tệp' }).click();
  await (await files).setFiles({ name: 'de-cuong.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF') });
  await page.getByRole('button', { name: 'Gửi', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Tải tệp de-cuong.pdf' })).toBeVisible(); expect(uploads).toBe(1);
  const download = page.waitForEvent('download'); await page.getByRole('button', { name: 'Tải tệp de-cuong.pdf' }).click();
  expect((await download).suggestedFilename()).toBe('de-cuong.pdf');
  await page.screenshot({ path: info.outputPath(`chat-files-sent-${width}.png`) });
});
