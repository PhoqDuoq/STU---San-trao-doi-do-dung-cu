import { afterEach, expect, it, vi } from 'vitest';
import { listingSchema, ownerApi } from './ownerApi';
import { protectedApi } from '@/features/session/client';
afterEach(() => vi.restoreAllMocks());
const valid = { categoryId: '1', title: ' Giáo trình ', description: 'Còn tốt', price: '0', itemCondition: 'USED', conditionPercent: '' };
it('accepts zero price, trims fields and omits optional condition', () => {
  expect(listingSchema.parse(valid)).toEqual({ categoryId: 1, title: 'Giáo trình', description: 'Còn tốt', price: 0, itemCondition: 'USED', conditionPercent: undefined });
});
it.each([{ price: '' }, { price: '-1' }, { title: ' ' }, { title: 'x'.repeat(201) }, { categoryId: '' }, { conditionPercent: '101' }, { conditionPercent: '1.5' }])('rejects invalid fields %j', patch => {
  expect(listingSchema.safeParse({ ...valid, ...patch }).success).toBe(false);
});
it('update omits images and create sends explicit moderation intent', async () => {
  const fields = listingSchema.parse(valid);
  const put = vi.spyOn(protectedApi, 'put').mockResolvedValue({ data: { success: true, data: { id: 1 } } });
  const post = vi.spyOn(protectedApi, 'post').mockResolvedValue({ data: { success: true, data: { id: 1 } } });
  await ownerApi.update(1, fields); await ownerApi.create(fields, true);
  expect(put).toHaveBeenCalledWith('/api/v1/listings/1', fields);
  expect(put.mock.calls[0][1]).not.toHaveProperty('images');
  expect(post).toHaveBeenCalledWith('/api/v1/listings', { ...fields, submitForReview: true });
});
