import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Flag, MessageCircle, RefreshCw, Search, Send, UserRound } from 'lucide-react';
import { ReportModal } from '@/features/listings/ReportModal';
import { useSession } from '@/features/session/Session';
import { isCurrentSession, protectedApi, sessionGeneration } from '@/features/session/client';
import { displayDate, errorText, getData, money, type Listing, type Page } from '@/shared/api';
import { useResource } from '@/shared/useResource';
import { Button } from '@/shared/ui';
import { chatData, sendMessage, startConversation, type Conversation, type ConversationPage, type Message } from './api';
import './chat.css';

export function ChatButton({ listing }: { listing: Listing }) {
  const session = useSession(); const navigate = useNavigate(); const lock = useRef(false);
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  if (session.user?.id === listing.sellerId) return <Link className="button" to="/chat">Xem tin nhắn của tôi</Link>;
  return <><Button className="primary chat-contact" disabled={busy || session.status === 'loading' || listing.status !== 'PUBLISHED'} onClick={async () => {
    if (session.status !== 'authenticated') { navigate(`/login?redirect=${encodeURIComponent(`/listings/${listing.id}`)}`); return; }
    if (lock.current) return; lock.current = true; setBusy(true); setError(''); const origin = sessionGeneration();
    try { const conversation = await startConversation(listing.id, listing.sellerId); if (isCurrentSession(origin)) navigate(`/chat/${conversation.id}`); }
    catch (cause) { if (isCurrentSession(origin)) setError(errorText(cause)); }
    finally { lock.current = false; setBusy(false); }
  }}><MessageCircle size={18} aria-hidden="true"/>{busy ? 'Đang mở trò chuyện…' : 'Chat với người bán'}</Button>{error && <p role="alert" className="field-error">{error}</p>}</>;
}
export function ChatPage() {
  const session = useSession();
  useEffect(() => { document.title = 'Chat | STU Marketplace'; }, []);
  if (session.status === 'loading') return <section className="container chat-prompt" role="status">Đang kiểm tra phiên đăng nhập…</section>;
  if (session.status !== 'authenticated') return <section className="container chat-prompt"><MessageCircle size={40} aria-hidden="true"/><h1>Trò chuyện về món đồ bạn quan tâm</h1><p>Đăng nhập để trao đổi với người bán và thống nhất điểm hẹn.</p>{session.status === 'error' ? <Button onClick={session.retry}>Kiểm tra lại phiên</Button> : <Link className="button primary" to="/login?redirect=/chat">Đăng nhập</Link>}</section>;
  return <ChatWorkspace key={session.user!.id} userId={session.user!.id}/>;
}
function ChatWorkspace({ userId }: { userId: number }) {
  const { id } = useParams(); const valid = !!id && /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id));
  const [page, setPage] = useState(0); const [query, setQuery] = useState(''); const [unread, setUnread] = useState(false);
  const resource = useResource(useCallback(signal => chatData<ConversationPage>('/my-conversations', signal, { page, size: 20 }), [page]));
  const items = (resource.data?.content || []).filter(c => (!unread || c.unreadCount > 0) && `${c.id} ${c.listingId} ${c.lastMessage?.content || ''}`.toLocaleLowerCase('vi').includes(query.toLocaleLowerCase('vi')));
  return <section className={`chat-workspace ${id ? 'has-thread' : ''}`}><h1 className="sr-only">Trò chuyện STU</h1><div className="chat-sidebar"><div className="chat-sidebar-heading"><h2>Chat</h2><button className="icon-button" aria-label="Làm mới hội thoại" onClick={resource.retry}><RefreshCw size={18}/></button></div><label className="chat-search"><Search size={18} aria-hidden="true"/><span className="sr-only">Tìm trong hội thoại trên trang này</span><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Tìm nội dung hoặc mã tin"/></label><div className="chat-filters"><button aria-pressed={!unread} onClick={() => setUnread(false)}>Tất cả</button><button aria-pressed={unread} onClick={() => setUnread(true)}>Chưa đọc</button></div><div className="conversation-list" aria-label="Danh sách hội thoại">{resource.loading ? <p role="status">Đang tải hội thoại…</p> : resource.error ? <div role="alert"><p>{resource.error}</p><Button onClick={resource.retry}>Thử lại</Button></div> : items.length ? items.map(c => <Link className={`conversation-row ${String(c.id) === id ? 'selected' : ''}`} aria-current={String(c.id) === id ? 'page' : undefined} key={c.id} to={`/chat/${c.id}`}><span className="chat-avatar"><UserRound aria-hidden="true"/></span><span className="conversation-copy"><strong>Tin đăng #{c.listingId}</strong><span>{c.lastMessage?.content || 'Bắt đầu trao đổi về món đồ'}</span><small>{displayDate(c.lastMessageAt || c.createdAt)}</small></span>{c.unreadCount > 0 && <span className="chat-unread" aria-label={`${c.unreadCount} tin chưa đọc`}>{c.unreadCount}</span>}</Link>) : <p className="chat-empty">{query || unread ? 'Không có hội thoại phù hợp trên trang này.' : 'Chưa có cuộc trò chuyện. Mở tin đăng và chọn Chat với người bán.'}</p>}</div>{resource.data && resource.data.totalPages > 1 && <div className="chat-pagination"><Button disabled={page === 0} onClick={() => setPage(p => p - 1)}>Trước</Button><span>{page + 1}/{resource.data.totalPages}</span><Button disabled={resource.data.last} onClick={() => setPage(p => p + 1)}>Sau</Button></div>}</div>{valid ? <Thread key={`${userId}:${id}`} id={Number(id)} userId={userId} onRead={resource.retry}/> : <div className="chat-welcome"><MessageCircle size={52} aria-hidden="true"/><h2>{id ? 'Đường dẫn hội thoại không hợp lệ' : 'Cuộc trò chuyện'}</h2><p>Cuộc trò chuyện của bạn nằm ở đây.</p><Link className="button" to="/listings">Khám phá đồ dùng</Link>{id && <Link className="button" to="/chat">Danh sách hội thoại</Link>}</div>}</section>;
}
function Thread({ id, userId, onRead }: { id: number; userId: number; onRead: () => void }) {
  const conversation = useResource(useCallback(signal => chatData<Conversation>(`/${id}`, signal), [id]));
  const [messages, setMessages] = useState<Message[]>([]); const [page, setPage] = useState(-1); const [last, setLast] = useState(false);
  const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [text, setText] = useState(''); const [sending, setSending] = useState(false); const [sendError, setSendError] = useState(''); const [reportOpen, setReportOpen] = useState(false);
  const active = useRef(true); const lock = useRef(false); const end = useRef<HTMLDivElement>(null); const origin = useRef(sessionGeneration());
  const live = () => active.current && isCurrentSession(origin.current);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  const load = useCallback(async (next: number, signal?: AbortSignal) => {
    setLoading(true); setError('');
    try { const data = await chatData<Page<Message>>(`/${id}/messages`, signal, { page: next, size: 50 });
      if (signal?.aborted || !live()) return;
      setMessages(old => { const map = new Map((next === 0 ? [] : old).map(m => [m.id, m])); data.content.forEach(m => map.set(m.id, m)); return [...map.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id - b.id); }); setPage(next); setLast(data.last);
      if (next === 0) { requestAnimationFrame(() => end.current?.scrollIntoView({ block: 'nearest' })); }
      void protectedApi.patch(`/api/v1/conversations/${id}/read`).then(() => { if (live()) { onRead(); window.dispatchEvent(new Event('stu:chat-unread-changed')); } }).catch(() => { if (live()) setError('Đã tải tin nhắn nhưng chưa cập nhật được trạng thái đã đọc.'); });
    } catch (cause) { if (!signal?.aborted && live()) setError(errorText(cause)); }
    finally { if (!signal?.aborted && live()) setLoading(false); }
  }, [id]);
  useEffect(() => { const controller = new AbortController(); void load(0, controller.signal); return () => controller.abort(); }, [load]);
  const c = conversation.data; const other = c ? (c.buyerId === userId ? c.sellerId : c.buyerId) : null;
  const isSeller = c ? c.sellerId === userId : false;
  const quickReplies = isSeller
    ? ['Món đồ này vẫn còn bạn nhé!', 'Bạn có thể hẹn xem đồ tại sảnh STU nhé.', 'Mình có thể bớt nhẹ nếu bạn lấy sớm.']
    : ['Món đồ này còn không bạn?', 'Mình có thể xem đồ ở đâu?', 'Tình trạng đồ dùng thế nào?'];

  const submitMessage = async (rawContent: string, clearComposer = false) => {
    const content = rawContent.trim();
    if (lock.current || !content || !c) return;
    lock.current = true;
    setSending(true);
    setSendError('');
    try {
      const sent = await sendMessage(id, content);
      if (live()) {
        setMessages((old) => [...old.filter((m) => m.id !== sent.id), sent]);
        if (clearComposer) setText('');
        requestAnimationFrame(() => end.current?.scrollIntoView({ block: 'nearest' }));
      }
    } catch (cause) {
      if (live()) {
        setSendError(`${errorText(cause)} Nội dung được giữ lại; kiểm tra tin nhắn trước khi gửi lại.`);
        if (!clearComposer && !text.trim()) setText(content);
      }
    } finally {
      lock.current = false;
      if (live()) setSending(false);
    }
  };

  return <div className="chat-thread"><header className="thread-heading"><Link to="/chat" className="icon-button chat-back" aria-label="Quay lại danh sách chat"><ArrowLeft/></Link><span className="chat-avatar"><UserRound aria-hidden="true"/></span><div><h2>{other ? `Sinh viên #${other}` : 'Cuộc trò chuyện'}</h2><p>Trao đổi đồ dùng trong cộng đồng STU</p></div><div style={{ display: 'flex', alignItems: 'center', gap: 6, marginLeft: 'auto' }}><button className="icon-button" aria-label="Báo cáo người dùng vi phạm" title="Báo cáo người dùng" disabled={!other} onClick={() => setReportOpen(true)} style={{ color: '#be123c' }}><Flag size={18}/></button><button className="icon-button" aria-label="Làm mới tin nhắn" title="Làm mới tin nhắn" disabled={loading || sending} onClick={() => void load(0)}><RefreshCw size={18}/></button></div></header>{c && <ChatListing id={c.listingId}/>}<div className="message-feed" role="log" aria-label="Tin nhắn">{conversation.error && <div role="alert"><p>{conversation.error}</p><Button onClick={conversation.retry}>Tải lại hội thoại</Button></div>}{!last && page >= 0 && <Button disabled={loading || sending} onClick={() => void load(page + 1)}>Xem tin nhắn cũ hơn</Button>}{error && <div role="alert"><p>{error}</p><Button disabled={loading} onClick={() => void load(Math.max(0, page))}>Thử tải lại</Button></div>}{loading && <p role="status">Đang tải tin nhắn…</p>}{!loading && !error && !messages.length && <p className="chat-empty">Bắt đầu bằng một lời chào và câu hỏi về món đồ.</p>}{messages.map(m => <div key={m.id} className={`message ${m.senderId === userId ? 'outgoing' : 'incoming'}`}><p>{m.content}</p><small>{displayDate(m.createdAt)} {m.createdAt.slice(11, 16)}{m.senderId === userId ? ` · ${m.isRead ? 'Đã đọc' : 'Đã gửi'}` : ''}</small></div>)}<div ref={end}/></div><div className="quick-messages">{quickReplies.map(s => <button key={s} type="button" disabled={sending || loading || !c} onClick={() => void submitMessage(s, false)}>{s}</button>)}</div><form className="chat-composer" onSubmit={e => { e.preventDefault(); void submitMessage(text, true); }}><label className="sr-only" htmlFor="chat-content">Nhập tin nhắn</label><textarea id="chat-content" maxLength={4000} value={text} disabled={sending} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void submitMessage(text, true); } }} placeholder="Nhập tin nhắn…" rows={2}/><Button type="submit" className="primary" disabled={sending || loading || !text.trim() || !c}><Send size={18} aria-hidden="true"/>{sending ? 'Đang gửi…' : 'Gửi'}</Button><small>{text.length}/4000 · Enter để gửi, Shift + Enter để xuống dòng · Không chia sẻ mật khẩu hoặc mã xác thực.</small>{sendError && <p role="alert" className="field-error">{sendError}</p>}</form><ReportModal isOpen={reportOpen} onClose={() => setReportOpen(false)} targetType="USER" targetId={other} targetLabel={other ? `Sinh viên #${other}` : undefined}/></div>;
}
function ChatListing({ id }: { id: number }) {
  const resource = useResource(useCallback(signal => getData<Listing>(`/api/v1/listings/${id}`, signal), [id]));
  return <Link to={`/listings/${id}`} className="chat-product"><span className="chat-product-icon"><MessageCircle aria-hidden="true"/></span><span><strong>{resource.data?.title || `Tin đăng #${id}`}</strong><small>{resource.data ? money(resource.data.price) : 'Xem thông tin tin đăng'}</small></span></Link>;
}
