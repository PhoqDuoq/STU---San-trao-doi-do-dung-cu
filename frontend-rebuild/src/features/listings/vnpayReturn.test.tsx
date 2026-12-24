import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import '@/shared/i18n';
import { protectedApi } from '@/features/session/client';
import { ownerApi } from './ownerApi';
import { VnPayReturnPage } from './VnPayReturnPage';
afterEach(() => vi.restoreAllMocks());
const open = () => render(<MemoryRouter initialEntries={['/payment/vnpay-return?vnp_SecureHash=x']}><VnPayReturnPage/></MemoryRouter>);
it.each(['PENDING_REVIEW', 'REJECTED'])('reloading after payment still reports success and never resubmits a %s listing', async status => {
  vi.spyOn(protectedApi, 'get').mockResolvedValue({ data: { success: true, data: { success: true, listingId: 7 } } });
  vi.spyOn(ownerApi, 'detail').mockResolvedValue({ id: 7, status } as never);
  const review = vi.spyOn(ownerApi, 'review');
  open();
  expect(await screen.findByText(/Đã nhận phí đăng tin/)).toBeTruthy();
  expect(review).not.toHaveBeenCalled();
});
