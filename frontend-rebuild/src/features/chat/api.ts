// Gọi API trò chuyện, nối WebSocket và đếm số người có tin nhắn chưa đọc.
import { useEffect, useState } from 'react';
import { protectedApi } from '@/features/session/client';
import { useSession } from '@/features/session/Session';
import type { Envelope, Page } from '@/shared/api';
export interface Message { id: number; conversationId: number; senderId: number; messageType: string; content: string; isRead: boolean; createdAt: string }
export interface Conversation { id: number; listingId: number; buyerId: number; sellerId: number; lastMessageAt: string | null; createdAt: string; lastMessage: Message | null; unreadCount: number; completedAt?: string | null }
export async function chatData<T>(path: string, signal?: AbortSignal, params?: object): Promise<T> {
  const { data } = await protectedApi.get<Envelope<T>>(`/api/v1/conversations${path}`, { signal, params });
  if (!data.success) throw new Error(data.message || 'Chưa tải được cuộc trò chuyện.');
  return data.data;
}
export async function startConversation(listingId: number, sellerId: number) {
  const { data } = await protectedApi.post<Envelope<Conversation>>('/api/v1/conversations', { listingId, sellerId });
  if (!data.success || !data.data?.id) throw new Error(data.message || 'Chưa mở được cuộc trò chuyện.');
  return data.data;
}
export async function sendMessage(id: number, content: string) {
  const { data } = await protectedApi.post<Envelope<Message>>(`/api/v1/conversations/${id}/messages`, { content: content.trim(), messageType: 'TEXT' });
  if (!data.success || !data.data?.id) throw new Error(data.message || 'Chưa gửi được tin nhắn.');
  return data.data;
}
export async function sendAttachment(id: number, file: File) {
  const form = new FormData(); form.append('file', file);
  const { data } = await protectedApi.post<Envelope<Message>>(`/api/v1/conversations/${id}/attachments`, form, { timeout: 120000 });
  if (!data.success || !data.data?.id) throw new Error(data.message || 'Chưa gửi được tệp.');
  return data.data;
}
export async function loadAttachment(conversationId: number, messageId: number, signal?: AbortSignal) {
  const { data } = await protectedApi.get<Blob>(`/api/v1/conversations/${conversationId}/messages/${messageId}/attachment`, { responseType: 'blob', signal, timeout: 120000 });
  return data;
}
/**
 * Server báo có thay đổi (tin mới, đã đọc) thì gọi onChange; dữ liệu vẫn lấy qua API.
 * Vừa kết nối xong cũng gọi một lần để bù những gì lỡ khi mất kết nối. Rớt thì tự nối lại, giãn dần tới 30 giây.
 */
export function connectChat(onChange: () => void) {
  const url = new URL('/api/v1/chats/ws', import.meta.env.VITE_API_BASE_URL || window.location.origin);
  url.protocol = url.protocol.replace('http', 'ws');
  let socket: WebSocket; let timer = 0; let delay = 1000; let stopped = false;
  const open = () => {
    socket = new WebSocket(url);
    socket.onopen = () => socket.send(localStorage.getItem('accessToken') || '-');
    socket.onmessage = () => { delay = 1000; if (!stopped) onChange(); };
    socket.onclose = () => { if (!stopped) { timer = window.setTimeout(open, delay); delay = Math.min(delay * 2, 30000); } };
  };
  open();
  return () => { stopped = true; window.clearTimeout(timer); socket.close(); };
}
export type ConversationPage = Page<Conversation>;

export async function countUnreadSenders(userId: number, signal?: AbortSignal): Promise<number> {
  const data = await chatData<ConversationPage>('/my-conversations', signal, { page: 0, size: 100 });
  const senders = new Set<number>();
  for (const conv of data.content || []) {
    if ((conv.unreadCount ?? 0) > 0) {
      const otherUserId = conv.buyerId === userId ? conv.sellerId : conv.buyerId;
      senders.add(otherUserId);
    }
  }
  return senders.size;
}

export function useUnreadChatSenders() {
  const session = useSession();
  const [count, setCount] = useState(0);
  const userId = session.status === 'authenticated' ? session.user?.id : undefined;

  useEffect(() => {
    if (!userId) {
      setCount(0);
      return;
    }

    let cancelled = false;
    let controller = new AbortController();

    const refresh = () => {
      controller.abort();
      controller = new AbortController();
      void countUnreadSenders(userId, controller.signal)
        .then((next) => {
          if (!cancelled) setCount(next);
        })
        .catch(() => {
          // Ignore transient polling or abort errors
        });
    };

    refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, 15000);
    window.addEventListener('stu:chat-unread-changed', refresh);

    return () => {
      cancelled = true;
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener('stu:chat-unread-changed', refresh);
    };
  }, [userId]);

  return count;
}
