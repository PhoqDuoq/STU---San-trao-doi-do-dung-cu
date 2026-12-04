import { useEffect, useState } from 'react';
import { protectedApi } from '@/features/session/client';
import { useSession } from '@/features/session/Session';
import type { Envelope, Page } from '@/shared/api';
export interface Message { id: number; conversationId: number; senderId: number; messageType: string; content: string; isRead: boolean; createdAt: string }
export interface Conversation { id: number; listingId: number; buyerId: number; sellerId: number; lastMessageAt: string | null; createdAt: string; lastMessage: Message | null; unreadCount: number }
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
