import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Globe, Loader2 } from 'lucide-react';
import {
  MANAGED_LANGUAGES,
  type ManagedLanguageCode,
  useEnabledLanguages,
} from '@/i18n/languageSettings';
import { getCachedBundle, translateWithGemini } from '@/i18n/geminiTranslator';

export function VietnamFlag({ size = 22 }: { size?: number }) {
  const height = Math.round((size * 2) / 3);
  return (
    <svg width={size} height={height} viewBox="0 0 30 20" aria-hidden="true" style={{ borderRadius: 3, display: 'block', boxShadow: '0 0 0 1px rgba(15,23,42,0.12)' }}>
      <rect width="30" height="20" fill="#DA251D" />
      <polygon fill="#FFFF00" points="15,4 16.47,8.52 21.22,8.52 17.38,11.31 18.85,15.83 15,13.04 11.15,15.83 12.62,11.31 8.78,8.52 13.53,8.52" />
    </svg>
  );
}

export function UkFlag({ size = 22 }: { size?: number }) {
  const height = Math.round((size * 2) / 3);
  return (
    <svg width={size} height={height} viewBox="0 0 60 40" aria-hidden="true" style={{ borderRadius: 3, display: 'block', boxShadow: '0 0 0 1px rgba(15,23,42,0.12)' }}>
      <rect width="60" height="40" fill="#012169" />
      <path d="M0,0 L60,40 M60,0 L0,40" stroke="#FFFFFF" strokeWidth="8" />
      <path d="M0,0 L60,40 M60,0 L0,40" stroke="#C8102E" strokeWidth="4" />
      <path d="M30,0 V40 M0,20 H60" stroke="#FFFFFF" strokeWidth="12" />
      <path d="M30,0 V40 M0,20 H60" stroke="#C8102E" strokeWidth="7" />
    </svg>
  );
}

export function JapanFlag({ size = 22 }: { size?: number }) {
  const height = Math.round((size * 2) / 3);
  return (
    <svg width={size} height={height} viewBox="0 0 30 20" aria-hidden="true" style={{ borderRadius: 3, display: 'block', boxShadow: '0 0 0 1px rgba(15,23,42,0.12)' }}>
      <rect width="30" height="20" fill="#FFFFFF" />
      <circle cx="15" cy="10" r="6" fill="#BC002D" />
    </svg>
  );
}

export function KoreaFlag({ size = 22 }: { size?: number }) {
  const height = Math.round((size * 2) / 3);
  return (
    <svg width={size} height={height} viewBox="0 0 30 20" aria-hidden="true" style={{ borderRadius: 3, display: 'block', boxShadow: '0 0 0 1px rgba(15,23,42,0.12)' }}>
      <rect width="30" height="20" fill="#FFFFFF" />
      <circle cx="15" cy="10" r="4.5" fill="#CD2E3A" />
      <path d="M10.5,10 A4.5,4.5 0 0,0 19.5,10 A2.25,2.25 0 0,0 15,10 A2.25,2.25 0 0,1 10.5,10 Z" fill="#0047A0" />
    </svg>
  );
}

export function ChinaFlag({ size = 22 }: { size?: number }) {
  const height = Math.round((size * 2) / 3);
  return (
    <svg width={size} height={height} viewBox="0 0 30 20" aria-hidden="true" style={{ borderRadius: 3, display: 'block', boxShadow: '0 0 0 1px rgba(15,23,42,0.12)' }}>
      <rect width="30" height="20" fill="#DE2910" />
      <polygon fill="#FFDE00" points="6,3 6.8,5.5 9.4,5.5 7.3,7 8.1,9.5 6,8 3.9,9.5 4.7,7 2.6,5.5 5.2,5.5" />
      <circle cx="11.5" cy="3.2" r="0.8" fill="#FFDE00" />
      <circle cx="13.2" cy="5.2" r="0.8" fill="#FFDE00" />
      <circle cx="13.2" cy="7.8" r="0.8" fill="#FFDE00" />
      <circle cx="11.5" cy="9.6" r="0.8" fill="#FFDE00" />
    </svg>
  );
}

export function FranceFlag({ size = 22 }: { size?: number }) {
  const height = Math.round((size * 2) / 3);
  return (
    <svg width={size} height={height} viewBox="0 0 30 20" aria-hidden="true" style={{ borderRadius: 3, display: 'block', boxShadow: '0 0 0 1px rgba(15,23,42,0.12)' }}>
      <rect width="10" height="20" x="0" fill="#002395" />
      <rect width="10" height="20" x="10" fill="#FFFFFF" />
      <rect width="10" height="20" x="20" fill="#ED2939" />
    </svg>
  );
}

export function LanguageFlag({ code, size = 22 }: { code: ManagedLanguageCode; size?: number }) {
  if (code === 'en') return <UkFlag size={size} />;
  if (code === 'ja') return <JapanFlag size={size} />;
  if (code === 'ko') return <KoreaFlag size={size} />;
  if (code === 'zh') return <ChinaFlag size={size} />;
  if (code === 'fr') return <FranceFlag size={size} />;
  return <VietnamFlag size={size} />;
}

const FLAG_IMAGES: string[] = ['vi', 'en', 'ja', 'ko', 'zh']; // có ảnh trong public/flags, ngôn ngữ khác dùng cờ SVG

export function LanguageSwitcher() {
  const { i18n } = useTranslation();
  const enabled = useEnabledLanguages();
  const [open, setOpen] = useState(false);
  const [translatingCode, setTranslatingCode] = useState<ManagedLanguageCode | null>(null);
  const [toastMsg, setToastMsg] = useState<{ text: string; isError?: boolean } | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  const currentCode = ((i18n.language || 'vi').slice(0, 2) as ManagedLanguageCode);
  const activeCode: ManagedLanguageCode = enabled.includes(currentCode) ? currentCode : 'vi';

  // If Admin disables the currently selected language, fall back to Vietnamese immediately
  useEffect(() => {
    if (!enabled.includes(currentCode)) {
      void i18n.changeLanguage('vi');
    }
  }, [enabled, currentCode, i18n]);

  // Close dropdown on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!wrapperRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  // Auto-hide toast message
  useEffect(() => {
    if (!toastMsg) return;
    const timer = window.setTimeout(() => setToastMsg(null), toastMsg.isError ? 5000 : 2800);
    return () => window.clearTimeout(timer);
  }, [toastMsg]);

  const visibleLanguages = MANAGED_LANGUAGES.filter((l) => enabled.includes(l.code));

  if (visibleLanguages.length <= 1) {
    return null;
  }

  const handleSelect = async (code: ManagedLanguageCode) => {
    setOpen(false);
    if (code === activeCode || translatingCode) return;

    const langInfo = MANAGED_LANGUAGES.find((l) => l.code === code);
    if (!langInfo) return;

    const isCached = code === 'vi' || Boolean(getCachedBundle(code));
    if (!isCached) {
      setToastMsg({ text: `Đang dịch giao diện sang ${langInfo.nameVi}...` });
    }

    setTranslatingCode(code);
    try {
      await translateWithGemini(code, langInfo.apiName);
      if (!isCached) {
        setToastMsg({ text: `Đã chuyển sang ${langInfo.nameNative}` });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể dịch ngôn ngữ lúc này.';
      setToastMsg({ text: msg, isError: true });
    } finally {
      setTranslatingCode(null);
    }
  };

  return (
    <div ref={wrapperRef} className="rel">
      <button
        type="button"
        className="pill-btn lang-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label="Chọn ngôn ngữ"
        title="Chọn ngôn ngữ hiển thị"
        disabled={Boolean(translatingCode)}
        onClick={() => setOpen((prev) => !prev)}
      >
        {translatingCode ? <Loader2 size={20} className="spin" aria-hidden="true" /> : <Globe size={20} aria-hidden="true" />}
        <span>{activeCode.toUpperCase()}</span>
      </button>

      {open && (
        <div id={menuId} role="menu" aria-label="Danh sách ngôn ngữ" className="popover lang-panel">
          {visibleLanguages.map((item) => {
            const isSelected = item.code === activeCode;
            return (
              <button key={item.code} type="button" role="menuitemradio" aria-checked={isSelected} onClick={() => void handleSelect(item.code)}>
                {FLAG_IMAGES.includes(item.code)
                  ? <img className="flag" src={`/flags/${item.code}.png`} alt="" width={24} height={16} />
                  : <LanguageFlag code={item.code} size={24} />}
                <span>{item.nameNative}</span>
                {isSelected && <Check size={16} className="push" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}

      {toastMsg && (
        <div
          role={toastMsg.isError ? 'alert' : 'status'}
          style={{
            position: 'fixed',
            bottom: 24,
            right: 24,
            zIndex: 200,
            background: toastMsg.isError ? '#991b1b' : '#0f172a',
            color: '#ffffff',
            padding: '10px 16px',
            borderRadius: 10,
            fontSize: 13,
            boxShadow: '0 10px 25px rgba(15, 23, 42, 0.25)',
            maxWidth: 340,
            lineHeight: 1.45,
          }}
        >
          {toastMsg.text}
        </div>
      )}
    </div>
  );
}
