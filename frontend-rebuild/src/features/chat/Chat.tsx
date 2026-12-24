// Trang trò chuyện: danh sách cuộc trò chuyện (ConvoRow) bên trái, khung tin nhắn (Thread) bên phải.
import { Fragment, useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  FileText,
  Image as ImageIcon,
  MessageCircle,
  Paperclip,
  RefreshCw,
  Search,
  Send,
  X,
} from 'lucide-react';
import { isGone, validId, type PublicSeller } from '@/features/listings/Pages';
import { useSellerActivity } from '@/features/listings/useSellerActivity';
import { useSession } from '@/features/session/Session';
import { ChatReviewStrip } from '@/features/reviews/MyReviews';
import { useTranslation } from 'react-i18next';
import { isCurrentSession, protectedApi, sessionGeneration } from '@/features/session/client';
import { displayDate, errorText, getData, isDisplayableImageUrl, money, type Listing, type Page } from '@/shared/api';
import { useResource } from '@/shared/useResource';
import { Button } from '@/shared/ui';
import { ChatFile, ChatImage, EmojiPicker, FILE_ACCEPT, FILE_MAX, IMAGE_ACCEPT, useObjectUrl } from './ChatFiles';
import {
  chatData,
  connectChat,
  sendAttachment,
  sendMessage,
  startConversation,
  type Conversation,
  type ConversationPage,
  type Message,
} from './api';
import './chat.css';

export function ChatButton({ listing }: { listing: Listing }) {
  const { t } = useTranslation();
  const session = useSession();
  const navigate = useNavigate();
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (session.user?.id === listing.sellerId)
    return (
      <Link className="button" to="/chat">
        {t('chat.viewMyMessages')}
      </Link>
    );
  return (
    <>
      <Button
        className="primary chat-contact"
        disabled={busy || session.status === 'loading' || listing.status !== 'PUBLISHED'}
        onClick={async () => {
          if (session.status !== 'authenticated') {
            navigate(`/login?redirect=${encodeURIComponent(`/listings/${listing.id}`)}`);
            return;
          }
          if (lock.current) return;
          lock.current = true;
          setBusy(true);
          setError('');
          const origin = sessionGeneration();
          try {
            const conversation = await startConversation(listing.id, listing.sellerId);
            if (isCurrentSession(origin)) navigate(`/chat/${conversation.id}`);
          } catch (cause) {
            if (isCurrentSession(origin)) setError(errorText(cause));
          } finally {
            lock.current = false;
            setBusy(false);
          }
        }}
      >
        <MessageCircle size={18} aria-hidden="true" />
        {busy ? t('chat.openingChat') : t('chat.chatWithSeller')}
      </Button>
      {error && (
        <p role="alert" className="field-error">
          {error}
        </p>
      )}
    </>
  );
}
export function ChatPage() {
  const { t } = useTranslation();
  const session = useSession();
  useEffect(() => {
    document.title = t('chat.pageTitle');
  }, [t]);
  if (session.status === 'loading')
    return (
      <section className="container chat-prompt" role="status">
        {t('chat.checkingSession')}
      </section>
    );
  if (session.status !== 'authenticated')
    return (
      <section className="container chat-prompt">
        <MessageCircle size={40} aria-hidden="true" />
        <h1>{t('chat.promptTitle')}</h1>
        <p>{t('chat.promptDesc')}</p>
        {session.status === 'error' ? (
          <Button onClick={session.retry}>{t('chat.recheckSession')}</Button>
        ) : (
          <Link className="button primary" to="/login?redirect=/chat">
            {t('auth.signIn')}
          </Link>
        )}
      </section>
    );
  return <ChatWorkspace key={session.user!.id} userId={session.user!.id} />;
}
/** Dữ liệu chat đã tải, sống cùng ChatWorkspace: đổi hội thoại thì hiện ngay bản cũ rồi cập nhật ngầm. */
type Kept = Map<string, unknown>;
function useKept<T>(kept: Kept, key: string, load: (signal: AbortSignal) => Promise<T>) {
  const resource = useResource(load);
  if (resource.data !== undefined) kept.set(key, resource.data);
  return { ...resource, data: resource.data ?? (kept.get(key) as T | undefined) };
}
// Dự phòng khi WebSocket bị rớt hoặc bị chặn; bình thường server báo ngay qua connectChat.
const FALLBACK_POLL_MS = 30000;
const merge = (old: Message[], next: Message[]) =>
  [...new Map([...old, ...next].map(m => [m.id, m])).values()].sort(
    (a, b) => a.createdAt.localeCompare(b.createdAt) || a.id - b.id,
  );
const sameDay = (iso: string) => iso.slice(0, 10) === new Date().toLocaleDateString('sv');
const shortTime = (iso: string | null) => (iso && sameDay(iso) ? iso.slice(11, 16) : displayDate(iso));
function ChatWorkspace({ userId }: { userId: number }) {
  const { t } = useTranslation();
  const { id } = useParams();
  const valid = validId(id);
  const [page, setPage] = useState(0);
  const [query, setQuery] = useState('');
  const [unread, setUnread] = useState(false);
  const [labels, setLabels] = useState<Record<number, string>>({});
  const onLabel = useCallback(
    (key: number, label: string) => setLabels(old => (old[key] === label ? old : { ...old, [key]: label })),
    [],
  );
  const [kept] = useState<Kept>(() => new Map());
  const resource = useKept(
    kept,
    'list',
    useCallback(signal => chatData<ConversationPage>('/my-conversations', signal, { page, size: 20 }), [page]),
  );
  const refreshList = useRef(resource.retry);
  refreshList.current = resource.retry;
  const refreshThread = useRef(async () => {});
  useEffect(() => {
    // Tab đang ẩn thì đợi: tải tin là đánh dấu đã đọc, mà người dùng chưa nhìn thấy.
    const sync = () => {
      if (document.visibilityState === 'visible') {
        refreshList.current();
        void refreshThread.current();
      }
    };
    const disconnect = connectChat(() => {
      sync();
      window.dispatchEvent(new Event('stu:chat-unread-changed'));
    });
    const timer = window.setInterval(sync, FALLBACK_POLL_MS);
    document.addEventListener('visibilitychange', sync);
    return () => {
      disconnect();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);
  const q = query.trim().toLocaleLowerCase('vi');
  const rows = (resource.data?.content || []).map(c => ({
    c,
    shown:
      (!unread || c.unreadCount > 0) &&
      (
        labels[c.id] ??
        `${t('common.student')} #${c.buyerId === userId ? c.sellerId : c.buyerId} ${t('listing.itemLabel')} #${c.listingId}`
      )
        .toLocaleLowerCase('vi')
        .includes(q),
  }));
  return (
    <section className="container wide-chat">
      <div className={`chat ${id ? 'has-convo' : ''}`}>
        <aside className="chat-side" aria-label={t('chat.conversationList')}>
          <div className="chat-title">
            <h1>{t('chat.title')}</h1>
            <button
              className="icon-button"
              aria-label={t('chat.refreshConversations')}
              title={t('chat.refreshConversations')}
              onClick={resource.retry}
            >
              <RefreshCw size={16} />
            </button>
          </div>
          <label className="chat-find">
            <Search size={16} aria-hidden="true" />
            <span className="sr-only">{t('chat.searchLabel')}</span>
            <input
              type="search"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder={t('chat.searchPlaceholder')}
            />
          </label>
          <div className="pill-row" role="group" aria-label={t('chat.filterLabel')}>
            <button className="pill" aria-pressed={!unread} onClick={() => setUnread(false)}>
              {t('common.all')}
            </button>
            <button className="pill" aria-pressed={unread} onClick={() => setUnread(true)}>
              {t('chat.unread')}
            </button>
          </div>
          {resource.error && (
            <div className="cv-none" role="alert">
              <p>{resource.error}</p>
              <Button onClick={resource.retry}>{t('common.retry')}</Button>
            </div>
          )}
          {resource.loading && !resource.data ? (
            <p className="cv-none" role="status">
              {t('chat.loadingConversations')}
            </p>
          ) : (
            resource.data && (
              <ul className="convos">
                {rows.map(({ c, shown }) => (
                  <ConvoRow
                    key={c.id}
                    kept={kept}
                    c={c}
                    userId={userId}
                    current={String(c.id) === id}
                    hidden={!shown}
                    onLabel={onLabel}
                  />
                ))}
                {!rows.some(r => r.shown) && (
                  <li className="cv-none">
                    {rows.length ? t('chat.noMatchingConversations') : t('chat.noConversationsYet')}
                  </li>
                )}
              </ul>
            )
          )}
          {resource.data && resource.data.totalPages > 1 && (
            <div className="chat-pagination">
              <Button disabled={page === 0} onClick={() => setPage(p => p - 1)}>
                {t('common.prev')}
              </Button>
              <span>
                {page + 1}/{resource.data.totalPages}
              </span>
              <Button disabled={resource.data.last} onClick={() => setPage(p => p + 1)}>
                {t('common.next')}
              </Button>
            </div>
          )}
        </aside>
        {valid ? (
          <Thread
            key={`${userId}:${id}`}
            refresh={refreshThread}
            kept={kept}
            listed={resource.data?.content.find(c => String(c.id) === id)}
            id={Number(id)}
            userId={userId}
            onRead={resource.retry}
          />
        ) : (
          <div className="chat-empty">
            <MessageCircle size={56} aria-hidden="true" />
            <p>{id ? t('chat.invalidConversationUrl') : t('chat.pickConversation')}</p>
            {id && (
              <Link className="button" to="/chat">
                {t('chat.conversationList')}
              </Link>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
function ConvoRow({
  kept,
  c,
  userId,
  current,
  hidden,
  onLabel,
}: {
  kept: Kept;
  c: Conversation;
  userId: number;
  current: boolean;
  hidden: boolean;
  onLabel: (id: number, label: string) => void;
}) {
  const { t } = useTranslation();
  const otherId = c.buyerId === userId ? c.sellerId : c.buyerId;
  const person = useKept(
    kept,
    `user:${otherId}`,
    useCallback(signal => getData<PublicSeller>(`/api/v1/users/${otherId}/public`, signal), [otherId]),
  );
  const item = useKept(
    kept,
    `listing:${c.listingId}`,
    useCallback(signal => getData<Listing>(`/api/v1/listings/${c.listingId}`, signal), [c.listingId]),
  );
  const name = person.data?.fullName || `${t('common.student')} #${otherId}`;
  const title = item.data?.title || `${t('listing.itemLabel')} #${c.listingId}`;
  useEffect(() => onLabel(c.id, `${name} ${title}`), [c.id, name, title, onLabel]);
  const last = c.lastMessage;
  return (
    <li hidden={hidden}>
      <Link to={`/chat/${c.id}`} aria-current={current ? 'page' : undefined}>
        <span className="avatar" aria-hidden="true">
          {name[0]}
        </span>
        <span className="cv-body">
          <strong>{name}</strong>
          <small>{title}</small>
          <span className="cv-last">
            {last
              ? `${last.senderId === userId ? t('chat.youPrefix') : ''}${last.messageType === 'IMAGE' ? t('chat.photo') : last.content}`
              : t('chat.startChatHint')}
          </span>
        </span>
        <span className="cv-meta">
          <small>{shortTime(c.lastMessageAt || c.createdAt)}</small>
          {c.unreadCount > 0 && !current && (
            <span className="dot-count static" aria-label={t('chat.unreadCount', { count: c.unreadCount })}>
              {c.unreadCount}
            </span>
          )}
        </span>
      </Link>
    </li>
  );
}
function Peer({ id, person }: { id: number; person?: PublicSeller }) {
  const { t } = useTranslation();
  const { activity, text } = useSellerActivity(id, person?.lastActiveAt);
  const name = person?.fullName || `${t('common.student')} #${id}`;
  return (
    <>
      {person?.avatarUrl ? (
        <img className="avatar" src={person.avatarUrl} alt="" />
      ) : (
        <span className="avatar" aria-hidden="true">
          {name[0]}
        </span>
      )}
      <div className="s-name">
        <h2>{name}</h2>
        {isGone(person) ? (
          <small className="gone-label">{t('listing.accountGone')}</small>
        ) : (
          text && (
            <small>
              {activity === 'online' && <span className="online" aria-hidden="true" />}
              {text}
            </small>
          )
        )}
      </div>
    </>
  );
}
function Thread({
  refresh,
  kept,
  listed,
  id,
  userId,
  onRead,
}: {
  refresh: MutableRefObject<() => Promise<void>>;
  kept: Kept;
  listed?: Conversation;
  id: number;
  userId: number;
  onRead: () => void;
}) {
  const { t } = useTranslation();
  const conversation = useResource(useCallback(signal => chatData<Conversation>(`/${id}`, signal), [id]));
  const [messages, setMessages] = useState<Message[]>(
    () => (kept.get(`messages:${id}`) as Message[] | undefined) ?? [],
  );
  const [page, setPage] = useState(-1);
  const [last, setLast] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const active = useRef(true);
  const lock = useRef(false);
  const feed = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const origin = useRef(sessionGeneration());
  const live = () => active.current && isCurrentSession(origin.current);
  const toBottom = () =>
    requestAnimationFrame(() => {
      if (feed.current) feed.current.scrollTop = feed.current.scrollHeight;
    });
  useEffect(() => {
    active.current = true;
    toBottom();
    return () => {
      active.current = false;
    };
  }, []);
  useEffect(() => {
    if (messages.length) kept.set(`messages:${id}`, messages);
  }, [kept, id, messages]);
  const markRead = () =>
    protectedApi.patch(`/api/v1/conversations/${id}/read`).then(() => {
      if (live()) {
        onRead();
        window.dispatchEvent(new Event('stu:chat-unread-changed'));
      }
    });
  const load = useCallback(
    async (next: number, signal?: AbortSignal) => {
      setLoading(true);
      setError('');
      try {
        const data = await chatData<Page<Message>>(`/${id}/messages`, signal, { page: next, size: 50 });
        if (signal?.aborted || !live()) return;
        setMessages(old => merge(next === 0 ? [] : old, data.content));
        setPage(next);
        setLast(data.last);
        if (next === 0) toBottom();
        markRead().catch(() => {
          if (live()) setError(t('chat.markReadError'));
        });
      } catch (cause) {
        if (!signal?.aborted && live()) setError(errorText(cause));
      } finally {
        if (!signal?.aborted && live()) setLoading(false);
      }
    },
    [id],
  );
  useEffect(() => {
    const controller = new AbortController();
    void load(0, controller.signal);
    return () => controller.abort();
  }, [load]);
  // Tin mới tự hiện; chỉ cuộn xuống khi đang ở cuối để không giật lúc đọc tin cũ. Lỗi tạm thời thì đợi lần hỏi sau.
  const polling = useRef(false);
  const again = useRef(false);
  refresh.current = async () => {
    if (page < 0 || !live()) return;
    if (polling.current) {
      again.current = true;
      return;
    } // báo tới giữa lúc đang tải: tải thêm một lần để không sót tin
    polling.current = true;
    try {
      const { content } = await chatData<Page<Message>>(`/${id}/messages`, undefined, { page: 0, size: 50 });
      if (!live()) return;
      const box = feed.current;
      const atEnd = !box || box.scrollHeight - box.scrollTop - box.clientHeight < 80;
      setMessages(old => merge(old, content));
      if (!content.some(m => m.senderId !== userId && !m.isRead)) return;
      if (atEnd) toBottom();
      await markRead();
    } catch {
      /* lần hỏi sau thử lại */
    } finally {
      polling.current = false;
      if (again.current) {
        again.current = false;
        void refresh.current();
      }
    }
  };
  const c = conversation.data ?? (conversation.loading ? listed : undefined);
  const other = c ? (c.buyerId === userId ? c.sellerId : c.buyerId) : null;
  const peer = useKept(
    kept,
    `user:${other}`,
    useCallback(
      signal => (other ? getData<PublicSeller>(`/api/v1/users/${other}/public`, signal) : Promise.resolve(undefined)),
      [other],
    ),
  );
  // Người kia đã ngừng hoạt động: vẫn đọc được tin cũ, không gửi tin mới.
  const gone = isGone(peer.data);
  const quickReplies =
    c?.sellerId === userId
      ? [t('chat.sellerReply1'), t('chat.sellerReply2'), t('chat.sellerReply3')]
      : [t('chat.buyerReply1'), t('chat.buyerReply2'), t('chat.buyerReply3')];

  const [file, setFile] = useState<File | null>(null);
  const preview = useObjectUrl(file?.type.startsWith('image/') ? file : null);
  const pick = (chosen?: File) => {
    if (!chosen) return;
    if (chosen.size > FILE_MAX) {
      setSendError(t('chat.fileTooLarge'));
      return;
    }
    setSendError('');
    setFile(chosen);
    input.current?.focus();
  };
  const addEmoji = (emoji: string) => {
    const box = input.current;
    const from = box?.selectionStart ?? text.length;
    const to = box?.selectionEnd ?? from;
    if (text.length - (to - from) + emoji.length > 4000) return;
    setText(text.slice(0, from) + emoji + text.slice(to));
    requestAnimationFrame(() => {
      box?.focus();
      box?.setSelectionRange(from + emoji.length, from + emoji.length);
    });
  };
  const show = (sent: Message) => {
    setMessages(old => merge(old, [sent]));
    toBottom();
  };

  const submit = async () => {
    const content = text.trim();
    if (lock.current || (!content && !file) || !c) return;
    lock.current = true;
    setSending(true);
    setSendError('');
    try {
      // Tệp gửi xong là bỏ khỏi khung ngay: nếu phần chữ lỗi thì gửi lại không bị trùng tệp.
      if (file) {
        const sent = await sendAttachment(id, file);
        if (!live()) return;
        setFile(null);
        show(sent);
      }
      if (content) {
        const sent = await sendMessage(id, content);
        if (live()) {
          setText('');
          show(sent);
        }
      }
    } catch (cause) {
      // Bản nháp vẫn nằm trong ô nhập vì chỉ xoá khi gửi thành công.
      if (live()) setSendError(`${errorText(cause)} ${t('chat.draftPreserved')}`);
    } finally {
      lock.current = false;
      if (live()) {
        setSending(false);
        requestAnimationFrame(() => input.current?.focus());
      }
    }
  };

  return (
    <div className="chat-main">
      <header className="chat-head">
        <Link to="/chat" className="icon-button chat-back" aria-label={t('chat.backToList')}>
          <ArrowLeft size={20} />
        </Link>
        {other ? (
          <Peer key={other} id={other} person={peer.data} />
        ) : (
          <div className="s-name">
            <h2>{t('chat.conversations')}</h2>
          </div>
        )}
      </header>
      {c && <ChatListing kept={kept} id={c.listingId} />}
      {c?.completedAt && <ChatReviewStrip key={c.id} conversationId={c.id} />}
      <div className="msgs" ref={feed} role="log" aria-label={t('chat.messagesLog')}>
        {conversation.error && (
          <div role="alert">
            <p>{conversation.error}</p>
            <Button onClick={conversation.retry}>{t('chat.reloadConversation')}</Button>
          </div>
        )}
        {!last && page >= 0 && (
          <Button className="msgs-older" disabled={loading || sending} onClick={() => void load(page + 1)}>
            {t('chat.loadOlder')}
          </Button>
        )}
        {error && (
          <div role="alert">
            <p>{error}</p>
            <Button disabled={loading} onClick={() => void load(Math.max(0, page))}>
              {t('common.retry')}
            </Button>
          </div>
        )}
        {loading && !messages.length && (
          <p className="msgs-note" role="status">
            {t('chat.loadingMessages')}
          </p>
        )}
        {!loading && !error && !messages.length && <p className="msgs-note">{t('chat.emptyThread')}</p>}
        {messages.map(m => (
          <div key={m.id} className={`msg ${m.senderId === userId ? 'me' : ''}`}>
            {m.messageType === 'IMAGE' ? (
              <ChatImage message={m} kept={kept} />
            ) : m.messageType === 'FILE' ? (
              <ChatFile message={m} />
            ) : (
              <p>{m.content}</p>
            )}
            <time dateTime={m.createdAt}>
              {shortTime(m.createdAt)}
              {!sameDay(m.createdAt) && ` ${m.createdAt.slice(11, 16)}`}
              {m.senderId === userId ? ` · ${m.isRead ? t('chat.read') : t('chat.sent')}` : ''}
            </time>
          </div>
        ))}
      </div>
      {gone ? (
        <p className="chat-gone" role="note">
          {t('chat.peerGone')}
        </p>
      ) : (
        <>
          <div className="pill-row chat-quick">
            {quickReplies.map(s => (
              <button
                key={s}
                type="button"
                className="pill"
                onClick={() => {
                  setText(s);
                  input.current?.focus();
                }}
              >
                {s}
              </button>
            ))}
          </div>
          {file && (
            <div className="chat-pending">
              {preview ? <img src={preview} alt="" /> : <FileText size={22} aria-hidden="true" />}
              <span>{file.name}</span>
              <button
                type="button"
                className="icon-button"
                aria-label={t('chat.removeFile')}
                disabled={sending}
                onClick={() => setFile(null)}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
          )}
          <form
            className="ask chat-input"
            onSubmit={e => {
              e.preventDefault();
              void submit();
            }}
          >
            <EmojiPicker onPick={addEmoji} disabled={sending} />
            {(
              [
                ['chat.attachImage', IMAGE_ACCEPT, ImageIcon],
                ['chat.attachFile', FILE_ACCEPT, Paperclip],
              ] as const
            ).map(([label, accept, Icon]) => (
              <Fragment key={label}>
                <input
                  type="file"
                  hidden
                  accept={accept}
                  onChange={e => {
                    pick(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  className="icon-button"
                  aria-label={t(label)}
                  title={t(label)}
                  disabled={sending}
                  onClick={e => (e.currentTarget.previousElementSibling as HTMLInputElement).click()}
                >
                  <Icon size={20} aria-hidden="true" />
                </button>
              </Fragment>
            ))}
            <label className="sr-only" htmlFor="chat-content">
              {t('chat.inputLabel')}
            </label>
            <textarea
              id="chat-content"
              ref={input}
              rows={1}
              maxLength={4000}
              value={text}
              disabled={sending}
              onChange={e => setText(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void submit();
                }
              }}
              placeholder={t('chat.inputPlaceholder')}
            />
            {text.length >= 3600 && (
              <small className="chat-count" aria-live="polite">
                {text.length}/4000
              </small>
            )}
            <button
              type="submit"
              className="button primary chat-send"
              aria-label={t('chat.send')}
              aria-busy={sending}
              disabled={sending || loading || (!text.trim() && !file) || !c}
            >
              <Send size={18} aria-hidden="true" />
            </button>
          </form>
          {sendError && (
            <p role="alert" className="field-error chat-error">
              {sendError}
            </p>
          )}
        </>
      )}
    </div>
  );
}
function ChatListing({ kept, id }: { kept: Kept; id: number }) {
  const { t } = useTranslation();
  const resource = useKept(
    kept,
    `listing:${id}`,
    useCallback(signal => getData<Listing>(`/api/v1/listings/${id}`, signal), [id]),
  );
  if (resource.error)
    return (
      <div className="chat-item" role="note">
        <span className="ci-ph">
          <MessageCircle aria-hidden="true" />
        </span>
        <span>
          <span className="ci-title">{t('listing.goneTitle')}</span>
          <small>{`${t('listing.itemLabel')} #${id}`}</small>
        </span>
      </div>
    );
  const cover = resource.data?.images?.find(img => isDisplayableImageUrl(img.storageKey));
  return (
    <Link to={`/listings/${id}`} className="chat-item">
      <span className="ci-ph">
        {cover ? <img src={cover.storageKey} alt="" /> : <MessageCircle aria-hidden="true" />}
      </span>
      <span>
        <span className="ci-title">{resource.data?.title || `${t('listing.itemLabel')} #${id}`}</span>
        <strong>{resource.data ? money(resource.data.price) : t('chat.viewItemDetails')}</strong>
      </span>
    </Link>
  );
}
