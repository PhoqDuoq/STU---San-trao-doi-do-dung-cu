import { describe, expect, it } from 'vitest';
import { DEFAULT_PREFS, SECTIONS, moveSection, parsePrefs } from './adminPrefs';

describe('admin prefs', () => {
  it('falls back to defaults for missing or broken storage', () => {
    expect(parsePrefs(null)).toEqual(DEFAULT_PREFS);
    expect(parsePrefs('{oops')).toEqual(DEFAULT_PREFS);
  });
  it('drops unknown values and never hides pinned sections', () => {
    const p = parsePrefs(JSON.stringify({ theme: 'neon', accent: 'gold', density: 'tiny', order: ['users', 'ghost'], hidden: ['overview', 'appearance', 'billing', 'ghost'], home: 'billing' }));
    expect(p).toMatchObject({ theme: 'light', accent: 'blue', density: 'comfortable', hidden: ['billing'] });
    expect(p.home).toBe('overview'); // trang mở đầu không được là mục đang ẩn
    expect(p.order[0]).toBe('users');
    expect([...p.order].sort()).toEqual([...SECTIONS].sort()); // mục mới thêm sau vẫn có mặt
  });
  it('keeps prefs saved before Staff, Listings and Packages existed working', () => {
    const old = ['overview', 'users', 'categories', 'billing', 'audit-logs', 'cleanup', 'languages', 'appearance'];
    const p = parsePrefs(JSON.stringify({ theme: 'dark', order: old, hidden: ['categories'], home: 'billing' }));
    expect(p.order.slice(0, old.length)).toEqual(old); // thứ tự cũ giữ nguyên
    expect(p.order).toEqual(expect.arrayContaining(['staff', 'listings', 'packages'])); // mục mới được thêm vào, không bị ẩn
    expect(p.hidden).toEqual(['categories']);
    expect(p).toMatchObject({ theme: 'dark', home: 'billing' });
  });
  it('moves a section only within its group', () => {
    const group = ['cleanup', 'languages', 'appearance'] as const;
    expect(moveSection(SECTIONS, 'languages', -1, [...group]).filter((k) => group.includes(k as never))).toEqual(['languages', 'cleanup', 'appearance']);
    expect(moveSection(SECTIONS, 'cleanup', -1, [...group])).toEqual(SECTIONS); // đầu nhóm: không đổi
  });
});
