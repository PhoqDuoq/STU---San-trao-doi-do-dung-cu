import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const post = vi.fn((_url: string, _body: unknown) => Promise.resolve({ data: { success: true, data: {} } }));
vi.mock('@/features/session/client', async importOriginal => ({ ...await importOriginal<typeof import('@/features/session/client')>(), protectedApi: { post: (url: string, body: unknown) => post(url, body), get: vi.fn() } }));
await import('@/shared/i18n');
const { RateDialog } = await import('./MyReviews');

const task = { conversationId: 12, listingId: 7, otherUserId: 2, role: 'SELLER' as const, completedAt: '2026-12-20T10:00:00', rating: null, comment: null, reviewedAt: null };
const info = { name: 'Minh Anh', title: 'Laptop Dell', listing: undefined };

describe('RateDialog', () => {
  it('does not send without stars, then sends conversationId, 4 stars and the comment', async () => {
    const onDone = vi.fn();
    render(<RateDialog task={task} info={info} onClose={vi.fn()} onDone={onDone}/>);
    expect(screen.getByText('Đánh giá người bán Minh Anh')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Gửi đánh giá' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Vui lòng chọn số sao.');
    expect(post).not.toHaveBeenCalled();

    fireEvent.click(screen.getByLabelText('4 sao – Tốt'));
    expect(screen.getByText('Tốt')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Đúng hẹn' }));
    fireEvent.change(screen.getByLabelText('Nhận xét (không bắt buộc)'), { target: { value: 'Đúng hẹn. Bạn bán vui vẻ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Gửi đánh giá' }));

    await waitFor(() => expect(onDone).toHaveBeenCalledWith({ rating: 4, comment: 'Đúng hẹn. Bạn bán vui vẻ' }));
    expect(post).toHaveBeenCalledWith('/api/v1/reviews', { conversationId: 12, rating: 4, comment: 'Đúng hẹn. Bạn bán vui vẻ' });
  });
});
