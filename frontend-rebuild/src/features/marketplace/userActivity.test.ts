import { beforeEach, describe, expect, it } from 'vitest';
import { addSearch, clearViews, recordView, removeSearch, searches, views } from './userActivity';

describe('userActivity (guest, localStorage)', () => {
  beforeEach(() => localStorage.clear());

  it('keeps the 30 newest views, newest first, without duplicates', async () => {
    for (let id = 1; id <= 32; id++) await recordView(id, id % 3);
    await recordView(5, 2);
    const list = await views();
    expect(list).toHaveLength(30);
    expect(list[0]).toEqual({ listingId: 5, categoryId: 2 });
    expect(list.filter(v => v.listingId === 5)).toHaveLength(1);
    expect(list.map(v => v.listingId)).not.toContain(1);
    await clearViews();
    expect(await views()).toEqual([]);
  });

  it('keeps the 5 newest recent searches, deduplicated by query, and removes one', async () => {
    for (const q of ['a', 'b', 'c', 'd', 'e', 'f']) await addSearch('RECENT', q, `keyword=${q}`);
    await addSearch('RECENT', 'c', 'keyword=c');
    const list = await searches('RECENT');
    expect(list.map(s => s.label)).toEqual(['c', 'f', 'e', 'd', 'b']);
    await removeSearch(list[0]);
    expect((await searches('RECENT')).map(s => s.label)).toEqual(['f', 'e', 'd', 'b']);
  });

  it('saved searches require an account', async () => {
    await expect(addSearch('SAVED', 'laptop', 'keyword=laptop')).rejects.toThrow('SIGN_IN_REQUIRED');
    expect(await searches('SAVED')).toEqual([]);
  });
});
