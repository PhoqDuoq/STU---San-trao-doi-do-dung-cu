// Bảng chọn emoji, ảnh và tệp đính kèm trong tin nhắn.
import { useCallback, useEffect, useRef, useState } from 'react';
import { FileText, ImageOff, Smile } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { errorText } from '@/shared/api';
import { useResource } from '@/shared/useResource';
import { loadAttachment, type Message } from './api';

export const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif';
export const FILE_ACCEPT = '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip,.rar';
export const FILE_MAX = 10 * 1024 * 1024;
const EMOJIS =
  '😀 😄 😁 😂 🤣 😊 😍 😘 😎 🤔 😅 😢 😭 😡 😱 😴 🥰 🥺 😇 🙄 👍 👎 👌 🙏 👏 💪 🤝 👋 ✌️ 🤞 ❤️ 💔 🔥 ⭐ 🎉 🎁 💯 ✅ ❌ ❓ 📚 💻 📱 🎧 🛵 🏫 💰 📍'.split(
    ' ',
  );

export function EmojiPicker({ onPick, disabled }: { onPick: (emoji: string) => void; disabled: boolean }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);
  return (
    <div
      className="chat-emoji"
      ref={box}
      onKeyDown={e => {
        if (e.key === 'Escape' && open) {
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <button
        type="button"
        ref={trigger}
        className="icon-button"
        aria-label={t('chat.emoji')}
        title={t('chat.emoji')}
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen(!open)}
      >
        <Smile size={20} aria-hidden="true" />
      </button>
      {open && (
        <div className="popover emoji-panel" role="group" aria-label={t('chat.emoji')}>
          {EMOJIS.map(e => (
            <button key={e} type="button" onClick={() => onPick(e)}>
              {e}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** URL tạm cho ảnh trong bộ nhớ, tự thu hồi khi đổi ảnh hoặc rời màn hình. */
export function useObjectUrl(blob?: Blob | null) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!blob) {
      setUrl('');
      return;
    }
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  return url;
}

/** Ảnh cần token mới tải được nên không gắn thẳng vào src; ảnh đã tải giữ trong kept, không tải lại khi đổi hội thoại. */
export function ChatImage({ message: m, kept }: { message: Message; kept: Map<string, unknown> }) {
  const { t } = useTranslation();
  const image = useResource(
    useCallback(
      async signal => {
        const key = `image:${m.id}`;
        const blob = (kept.get(key) as Blob | undefined) ?? (await loadAttachment(m.conversationId, m.id, signal));
        kept.set(key, blob);
        return blob;
      },
      [kept, m.conversationId, m.id],
    ),
  );
  const url = useObjectUrl(image.data);
  if (image.error)
    return (
      <button type="button" className="msg-image broken" onClick={image.retry}>
        <ImageOff size={22} aria-hidden="true" />
        {t('chat.imageError')}
      </button>
    );
  return url ? (
    <a
      className="msg-image"
      href={url}
      target="_blank"
      rel="noreferrer"
      aria-label={t('chat.openImage', { name: m.content })}
    >
      <img src={url} alt={m.content} />
    </a>
  ) : (
    <span className="msg-image" role="status" aria-label={t('chat.loadingImage')} />
  );
}

export function ChatFile({ message: m }: { message: Message }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const download = async () => {
    setBusy(true);
    setError('');
    try {
      const url = URL.createObjectURL(await loadAttachment(m.conversationId, m.id));
      const link = document.createElement('a');
      link.href = url;
      link.download = m.content;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (cause) {
      setError(errorText(cause));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <button
        type="button"
        className="msg-file"
        disabled={busy}
        aria-busy={busy}
        aria-label={t('chat.downloadFile', { name: m.content })}
        onClick={() => void download()}
      >
        <FileText size={22} aria-hidden="true" />
        <span>{m.content}</span>
      </button>
      {error && (
        <small className="field-error" role="alert">
          {error}
        </small>
      )}
    </>
  );
}
