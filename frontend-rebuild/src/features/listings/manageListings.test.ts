import { describe, expect, it } from 'vitest';
import { actionsFor, tabOf, TABS } from './ManageListings';

describe('manage listings mapping', () => {
  it('maps every backend status to exactly one tab', () => {
    expect(['PUBLISHED', 'PENDING_REVIEW', 'PENDING_PAYMENT', 'DRAFT', 'REJECTED', 'REMOVED', 'HIDDEN', 'SOLD'].map(tabOf))
      .toEqual(['active', 'pending', 'pending', 'pending', 'rejected', 'rejected', 'hidden', 'sold']);
    expect(Object.values(TABS).flat()).toHaveLength(8);
  });

  it('gives each status the buttons from the spec', () => {
    const a = (status: string, publishedAt: string | null = null) => actionsFor({ status, publishedAt });
    expect(a('PUBLISHED')).toEqual(['view', 'edit', 'hide', 'sold']);
    expect(a('PENDING_REVIEW')).toEqual(['edit', 'delete']);
    expect(a('PENDING_PAYMENT')).toEqual(['edit', 'delete']);
    expect(a('DRAFT')).toEqual(['edit', 'review', 'delete']);
    expect(a('REJECTED')).toEqual(['editAgain', 'reviewAgain', 'delete']);
    expect(a('REMOVED')).toEqual([]);
    expect(a('HIDDEN')).toEqual(['edit']);
    expect(a('HIDDEN', '2026-12-01T00:00:00')).toEqual(['unhide', 'sold']);
    expect(a('SOLD')).toEqual(['view']);
  });
});
