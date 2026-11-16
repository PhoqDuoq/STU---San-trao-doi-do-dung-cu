import { describe, expect, it } from 'vitest';
import { parseListingQuery } from '@/pages/student/marketplaceQuery';
describe('Marketplace query boundary', () => {
  it('maps filters and sort to Backend contract', () => {
    expect(parseListingQuery(new URLSearchParams('keyword=Arduino&categoryId=2&minPrice=0&maxPrice=500000&condition=USED&sort=priceAsc&page=2'))).toEqual({ keyword: 'Arduino', categoryId: '2', minPrice: '0', maxPrice: '500000', condition: 'USED', sortBy: 'price', sortDir: 'ASC', page: 2, size: 16 });
  });
  it('rejects unsupported query values without forwarding arbitrary sort properties', () => {
    expect(parseListingQuery(new URLSearchParams('page=-1&minPrice=-4&maxPrice=abc&condition=BROKEN&sort=password'))).toMatchObject({ page: 0, minPrice: undefined, maxPrice: undefined, condition: undefined, sortBy: 'createdAt', sortDir: 'DESC' });
  });
  it('supports old search links and avoids fractional pagination', () => {
    expect(parseListingQuery(new URLSearchParams('search=book&page=1.5'))).toMatchObject({ keyword: 'book', page: 0 });
  });
});
