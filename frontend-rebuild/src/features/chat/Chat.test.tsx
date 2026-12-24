import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import '@/i18n/config';
import { publicApi } from '@/shared/api';
import { protectedApi } from '@/features/session/client';
import { ChatPage } from './Chat';

vi.mock('@/features/session/Session', () => ({ useSession: () => ({ status: 'authenticated', user: { id: 1 } }) }));

class FakeSocket {
  static last: FakeSocket; static count = 0; sent: string[] = [];
  onopen?: () => void; onmessage?: (e: { data: string }) => void; onclose?: () => void;
  constructor(public url: URL) { FakeSocket.last = this; FakeSocket.count++; }
  send(text: string) { this.sent.push(text); }
  close() {}
}

const convo = (id: number) => ({ id, listingId: id * 10, buyerId: 1, sellerId: id + 100, lastMessageAt: null, createdAt: '2026-12-22T10:00:00', lastMessage: null, unreadCount: 0 });
const page = (content: unknown[]) => ({ content, totalPages: 1, last: true });
const ok = (data: unknown) => Promise.resolve({ data: { success: true, data } } as never);
const never = () => new Promise<never>(() => {});
let incoming: unknown[] = []; let listFails = false;
let frozen = false; // true: mọi request sau đó treo, để thấy rõ thứ gì hiện ra mà không cần chờ mạng

beforeEach(() => {
  frozen = false; incoming = []; listFails = false;
  vi.stubGlobal('WebSocket', FakeSocket); FakeSocket.count = 0;
  localStorage.setItem('accessToken', 'token-1');
  vi.spyOn(protectedApi, 'patch').mockImplementation(() => ok(null));
  const get = (url: string) => {
    if (frozen) return never();
    if (url.endsWith('/my-conversations')) return listFails ? Promise.reject(new Error('mất mạng')) : ok(page([convo(1), convo(2)]));
    const messages = url.match(/conversations\/(\d+)\/messages$/);
    if (messages) return ok(page([{ id: Number(messages[1]), conversationId: Number(messages[1]), senderId: 9, messageType: 'TEXT', content: `Tin của ${messages[1]}`, isRead: true, createdAt: '2026-12-22T10:00:00' }, ...incoming]));
    const one = url.match(/conversations\/(\d+)$/);
    if (one) return ok(convo(Number(one[1])));
    const user = url.match(/users\/(\d+)\/public$/);
    if (user) return ok({ id: Number(user[1]), fullName: `Bạn ${user[1]}` });
    return ok({ id: 1, title: 'Món đồ', price: 1000, images: [] });
  };
  vi.spyOn(protectedApi, 'get').mockImplementation(get as never);
  vi.spyOn(publicApi, 'get').mockImplementation(get as never);
});

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); localStorage.clear(); });

it('switching conversations keeps the list and shows known data without waiting for the network', async () => {
  render(<MemoryRouter initialEntries={['/chat/1']}><Routes><Route path="/chat" element={<ChatPage/>}/><Route path="/chat/:id" element={<ChatPage/>}/></Routes></MemoryRouter>);
  await screen.findByText('Tin của 1');
  fireEvent.click(await screen.findByRole('link', { name: /Bạn 102/ }));
  await screen.findByText('Tin của 2');
  await waitFor(() => expect(protectedApi.patch).toHaveBeenCalledTimes(2));

  frozen = true;
  fireEvent.click(screen.getByRole('link', { name: /Bạn 101/ }));
  expect(await screen.findByRole('heading', { name: 'Bạn 101' })).toBeTruthy();
  expect(screen.getByText('Tin của 1')).toBeTruthy();
  expect(screen.queryByText('Tin của 2')).toBeNull();
  expect(screen.getByRole('link', { name: /Bạn 102/ })).toBeTruthy();
});

it('sends a picked file and an emoji, renders attachments, and refuses files over 10MB', async () => {
  URL.createObjectURL = vi.fn(() => 'blob:x'); URL.revokeObjectURL = vi.fn();
  incoming = [{ id: 50, conversationId: 1, senderId: 101, messageType: 'FILE', content: 'Đề cương.pdf', isRead: true, createdAt: '2026-12-22T10:01:00' },
    { id: 51, conversationId: 1, senderId: 101, messageType: 'IMAGE', content: 'ban.jpg', isRead: true, createdAt: '2026-12-22T10:02:00' }];
  const post = vi.spyOn(protectedApi, 'post').mockImplementation(((url: string, body: unknown) => ok(url.endsWith('/attachments')
    ? { id: 60, conversationId: 1, senderId: 1, messageType: 'FILE', content: (body as FormData).get('file') instanceof File ? 'bai.pdf' : '?', isRead: false, createdAt: '2026-12-22T10:03:00' }
    : { id: 61, conversationId: 1, senderId: 1, messageType: 'TEXT', content: (body as { content: string }).content, isRead: false, createdAt: '2026-12-22T10:04:00' })) as never);
  const { container } = render(<MemoryRouter initialEntries={['/chat/1']}><Routes><Route path="/chat/:id" element={<ChatPage/>}/></Routes></MemoryRouter>);
  expect(await screen.findByRole('button', { name: 'Tải tệp Đề cương.pdf' })).toBeTruthy();
  expect(await screen.findByRole('img', { name: 'ban.jpg' })).toBeTruthy();

  const picker = container.querySelectorAll<HTMLInputElement>('.chat-input input[type=file]')[1];
  const big = new File(['x'], 'to.pdf'); Object.defineProperty(big, 'size', { value: 10 * 1024 * 1024 + 1 });
  fireEvent.change(picker, { target: { files: [big] } });
  expect(screen.getByRole('alert').textContent).toContain('10MB');

  fireEvent.change(picker, { target: { files: [new File(['x'], 'bai.pdf')] } });
  fireEvent.click(screen.getByRole('button', { name: 'Biểu tượng cảm xúc' }));
  fireEvent.click(screen.getByRole('button', { name: '👍' }));
  fireEvent.click(screen.getByRole('button', { name: 'Gửi' }));
  expect(await screen.findByRole('button', { name: 'Tải tệp bai.pdf' })).toBeTruthy();
  expect(await screen.findByText('👍', { selector: '.msg p' })).toBeTruthy();
  expect(post.mock.calls.map(c => c[0])).toEqual(['/api/v1/conversations/1/attachments', '/api/v1/conversations/1/messages']);
  expect(screen.queryByRole('button', { name: 'Bỏ tệp đã chọn' })).toBeNull();
});

it('a socket notice loads new messages and marks them read; reconnects after a drop; a failed list refresh keeps the list', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  render(<MemoryRouter initialEntries={['/chat/1']}><Routes><Route path="/chat/:id" element={<ChatPage/>}/></Routes></MemoryRouter>);
  await screen.findByText('Tin của 1');
  await waitFor(() => expect(protectedApi.patch).toHaveBeenCalledTimes(1));

  const notice = (data: string) => act(async () => { FakeSocket.last.onmessage!({ data }); await vi.advanceTimersByTimeAsync(50); });
  FakeSocket.last.onopen!();
  expect(FakeSocket.last.url.href).toMatch(/^ws:.*\/api\/v1\/chats\/ws$/); // token không nằm trên URL
  expect(FakeSocket.last.sent).toEqual(['token-1']);
  await notice('0');
  expect(protectedApi.patch).toHaveBeenCalledTimes(1); // không có tin mới thì không ghi gì

  incoming = [{ id: 99, conversationId: 1, senderId: 101, messageType: 'TEXT', content: 'Tin mới tới', isRead: false, createdAt: '2026-12-22T10:05:00' }];
  const hidden = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  await notice('1');
  expect(screen.queryByText('Tin mới tới')).toBeNull(); // tab ẩn: chưa tải, chưa đánh dấu đã đọc
  hidden.mockRestore();
  await notice('1');
  expect(screen.getByText('Tin mới tới')).toBeTruthy();
  expect(screen.getByText('Tin của 1')).toBeTruthy();
  expect(protectedApi.patch).toHaveBeenCalledTimes(2);

  listFails = true;
  FakeSocket.last.onclose!();
  await act(() => vi.advanceTimersByTimeAsync(30000));
  expect(FakeSocket.count).toBe(2);
  expect(screen.getAllByRole('alert').length).toBeGreaterThan(0);
  expect(screen.getByRole('link', { name: /Bạn 102/ })).toBeTruthy();
});
