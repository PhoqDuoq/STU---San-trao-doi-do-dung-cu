import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Flag, MessageCircle, RefreshCw, Search, Send, UserRound } from 'lucide-react';
import { ReportModal } from '@/features/listings/ReportModal';
import { useSession } from '@/features/session/Session';
import { useTranslation } from 'react-i18next';
import { isCurrentSession, protectedApi, sessionGeneration } from '@/features/session/client';
import { displayDate, errorText, getData, money, type Listing, type Page } from '@/shared/api';
import { useResource } from '@/shared/useResource';
import { Button } from '@/shared/ui';
import { chatData, sendMessage, startConversation, type Conversation, type ConversationPage, type Message } from './api';
import './chat.css';

export function ChatButton({ listing }: { listing: Listing }) {
  const { t } = useTranslation();
  const session = useSession(); const navigate = useNavigate(); const lock = useRef(false);
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  if (session.user?.id === listing.sellerId) return <Link className="button" to="/chat">{t('chat.viewMyMessages')}</Link>;
  return <><Button className="primary chat-contact" disabled={busy || session.status === 'loading' || listing.status !== 'PUBLISHED'} onClick={async () => {
    if (session.status !== 'authenticated') { navigate(`/login?redirect=${encodeURIComponent(`/listings/${listing.id}`)}`); return; }
    if (lock.current) return; lock.current = true; setBusy(true); setError(''); const origin = sessionGeneration();
    try { const conversation = await startConversation(listing.id, listing.sellerId); if (isCurrentSession(origin)) navigate(`/chat/${conversation.id}`); }
    catch (cause) { if (isCurrentSession(origin)) setError(errorText(cause)); }
    finally { lock.current = false; setBusy(false); }
  }}><MessageCircle size={18} aria-hidden="true"/>{busy ? t('chat.openingChat') : t('chat.chatWithSeller')}</Button>{error && <p role="alert" className="field-error">{error}</p>}</>;
}
export function ChatPage() {
  const { t } = useTranslation();
  const session = useSession();
  useEffect(() => { document.title = t('chat.pageTitle'); }, [t]);
  if (session.status === 'loading') return <section className="container chat-prompt" role="status">{t('chat.checkingSession')}</section>;
  if (session.status !== 'authenticated') return <section className="container chat-prompt"><MessageCircle size={40} aria-hidden="true"/><h1>{t('chat.promptTitle')}</h1><p>{t('chat.promptDesc')}</p>{session.status === 'error' ? <Button onClick={session.retry}>{t('chat.recheckSession')}</Button> : <Link className="button primary" to="/login?redirect=/chat">{t('auth.signIn')}</Link>}</section>;
  return <ChatWorkspace key={session.user!.id} userId={session.user!.id}/>;
}
function ChatWorkspace({ userId }: { userId: number }) {
  const { t } = useTranslation();
  const { id } = useParams(); const valid = !!id && /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id));
  const [page, setPage] = useState(0); const [query, setQuery] = useState(''); const [unread, setUnread] = useState(false);
  const resource = useResource(useCallback(signal => chatData<ConversationPage>('/my-conversations', signal, { page, size: 20 }), [page]));
  const items = (resource.data?.content || []).filter(c => (!unread || c.unreadCount > 0) && `${c.id} ${c.listingId} ${c.lastMessage?.content || ''}`.toLocaleLowerCase('vi').includes(query.toLocaleLowerCase('vi')));
  return <section className={`chat-workspace ${id ? 'has-thread' : ''}`}><h1 className="sr-only">{t('chat.srTitle')}</h1><div className="chat-sidebar"><div className="chat-sidebar-heading"><h2>Chat</h2><button className="icon-button" aria-label={t('chat.refreshConversations')} onClick={resource.retry}><RefreshCw size={18}/></button></div><label className="chat-search"><Search size={18} aria-hidden="true"/><span className="sr-only">{t('chat.searchLabel')}</span><input value={query} onChange={e => setQuery(e.target.value)} placeholder={t('chat.searchPlaceholder')}/></label><div className="chat-filters"><button aria-pressed={!unread} onClick={() => setUnread(false)}>{t('common.all')}</button><button aria-pressed={unread} onClick={() => setUnread(true)}>{t('chat.unread')}</button></div><div className="conversation-list" aria-label={t('chat.conversationList')}>{resource.loading ? <p role="status">{t('chat.loadingConversations')}</p> : resource.error ? <div role="alert"><p>{resource.error}</p><Button onClick={resource.retry}>{t('common.retry')}</Button></div> : items.length ? items.map(c => <Link className={`conversation-row ${String(c.id) === id ? 'selected' : ''}`} aria-current={String(c.id) === id ? 'page' : undefined} key={c.id} to={`/chat/${c.id}`}><span className="chat-avatar"><UserRound aria-hidden="true"/></span><span className="conversation-copy"><strong>{t('listing.itemLabel')} #{c.listingId}</strong><span>{c.lastMessage?.content || t('chat.startChatHint')}</span><small>{displayDate(c.lastMessageAt || c.createdAt)}</small></span>{c.unreadCount > 0 && <span className="chat-unread" aria-label={t('chat.unreadCount', { count: c.unreadCount })}>{c.unreadCount}</span>}</Link>) : <p className="chat-empty">{query || unread ? t('chat.noMatchingConversations') : t('chat.noConversationsYet')}</p>}</div>{resource.data && resource.data.totalPages > 1 && <div className="chat-pagination"><Button disabled={page === 0} onClick={() => setPage(p => p - 1)}>{t('common.prev')}</Button><span>{page + 1}/{resource.data.totalPages}</span><Button disabled={resource.data.last} onClick={() => setPage(p => p + 1)}>{t('common.next')}</Button></div>}</div>{valid ? <Thread key={`${userId}:${id}`} id={Number(id)} userId={userId} onRead={resource.retry}/> : <div className="chat-welcome"><MessageCircle size={52} aria-hidden="true"/><h2>{id ? t('chat.invalidConversationUrl') : t('chat.conversations')}</h2><p>{t('chat.welcomeDesc')}</p><Link className="button" to="/listings">{t('marketplace.exploreHeading')}</Link>{id && <Link className="button" to="/chat">{t('chat.conversationList')}</Link>}</div>}</section>;
}
function Thread({ id, userId, onRead }: { id: number; userId: number; onRead: () => void }) {
  const { t } = useTranslation();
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
      void protectedApi.patch(`/api/v1/conversations/${id}/read`).then(() => { if (live()) { onRead(); window.dispatchEvent(new Event('stu:chat-unread-changed')); } }).catch(() => { if (live()) setError(t('chat.markReadError')); });
    } catch (cause) { if (!signal?.aborted && live()) setError(errorText(cause)); }
    finally { if (!signal?.aborted && live()) setLoading(false); }
  }, [id]);
  useEffect(() => { const controller = new AbortController(); void load(0, controller.signal); return () => controller.abort(); }, [load]);
  const c = conversation.data; const other = c ? (c.buyerId === userId ? c.sellerId : c.buyerId) : null;
  const isSeller = c ? c.sellerId === userId : false;
  const quickReplies = isSeller
    ? [t('chat.sellerReply1'), t('chat.sellerReply2'), t('chat.sellerReply3')]
    : [t('chat.buyerReply1'), t('chat.buyerReply2'), t('chat.buyerReply3')];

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
        setSendError(`${errorText(cause)} ${t('chat.draftPreserved')}`);
        if (!clearComposer && !text.trim()) setText(content);
      }
    } finally {
      lock.current = false;
      if (live()) setSending(false);
    }
  };

  return <div className="chat-thread"><header className="thread-heading"><Link to="/chat" className="icon-button chat-back" aria-label={t('chat.backToList')}><ArrowLeft/></Link><span className="chat-avatar"><UserRound aria-hidden="true"/></span><div><h2>{other ? `${t('common.student')} #${other}` : t('chat.conversations')}</h2><p>{t('chat.threadSubtitle')}</p></div><div style={{ display: 'flex', alignItems: 'center', gap: 6, marginLeft: 'auto' }}><button className="icon-button" aria-label={t('listing.reportUser')} title={t('listing.reportUser')} disabled={!other} onClick={() => setReportOpen(true)} style={{ color: '#be123c' }}><Flag size={18}/></button><button className="icon-button" aria-label={t('chat.refreshMessages')} title={t('chat.refreshMessages')} disabled={loading || sending} onClick={() => void load(0)}><RefreshCw size={18}/></button></div></header>{c && <ChatListing id={c.listingId}/>}<div className="message-feed" role="log" aria-label={t('chat.messagesLog')}>{conversation.error && <div role="alert"><p>{conversation.error}</p><Button onClick={conversation.retry}>{t('chat.reloadConversation')}</Button></div>}{!last && page >= 0 && <Button disabled={loading || sending} onClick={() => void load(page + 1)}>{t('chat.loadOlder')}</Button>}{error && <div role="alert"><p>{error}</p><Button disabled={loading} onClick={() => void load(Math.max(0, page))}>{t('common.retry')}</Button></div>}{loading && <p role="status">{t('chat.loadingMessages')}</p>}{!loading && !error && !messages.length && <p className="chat-empty">{t('chat.emptyThread')}</p>}{messages.map(m => <div key={m.id} className={`message ${m.senderId === userId ? 'outgoing' : 'incoming'}`}><p>{m.content}</p><small>{displayDate(m.createdAt)} {m.createdAt.slice(11, 16)}{m.senderId === userId ? ` · ${m.isRead ? t('chat.read') : t('chat.sent')}` : ''}</small></div>)}<div ref={end}/></div><div className="quick-messages">{quickReplies.map(s => <button key={s} type="button" disabled={sending || loading || !c} onClick={() => void submitMessage(s, false)}>{s}</button>)}</div><form className="chat-composer" onSubmit={e => { e.preventDefault(); void submitMessage(text, true); }}><label className="sr-only" htmlFor="chat-content">{t('chat.inputLabel')}</label><textarea id="chat-content" maxLength={4000} value={text} disabled={sending} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void submitMessage(text, true); } }} placeholder={t('chat.inputPlaceholder')} rows={2}/><Button type="submit" className="primary" disabled={sending || loading || !text.trim() || !c}><Send size={18} aria-hidden="true"/>{sending ? t('chat.sending') : t('chat.send')}</Button><small>{text.length}/4000 · {t('chat.composerHint')}</small>{sendError && <p role="alert" className="field-error">{sendError}</p>}</form><ReportModal isOpen={reportOpen} onClose={() => setReportOpen(false)} targetType="USER" targetId={other} targetLabel={other ? `${t('common.student')} #${other}` : undefined}/></div>;
}
function ChatListing({ id }: { id: number }) {
  const { t } = useTranslation();
  const resource = useResource(useCallback(signal => getData<Listing>(`/api/v1/listings/${id}`, signal), [id]));
  return <Link to={`/listings/${id}`} className="chat-product"><span className="chat-product-icon"><MessageCircle aria-hidden="true"/></span><span><strong>{resource.data?.title || `${t('listing.itemLabel')} #${id}`}</strong><small>{resource.data ? money(resource.data.price) : t('chat.viewItemDetails')}</small></span></Link>;
}
