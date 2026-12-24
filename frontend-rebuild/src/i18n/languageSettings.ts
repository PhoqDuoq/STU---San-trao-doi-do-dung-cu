// Danh sách ngôn ngữ và việc admin bật/tắt từng ngôn ngữ.
import { useEffect, useState } from 'react';

export type ManagedLanguageCode = 'vi' | 'en' | 'ja' | 'ko' | 'zh' | 'fr';

export interface ManagedLanguage {
  code: ManagedLanguageCode;
  nameVi: string;
  nameNative: string;
  apiName: string;
  required?: boolean;
}

export const MANAGED_LANGUAGES: ManagedLanguage[] = [
  { code: 'vi', nameVi: 'Tiếng Việt', nameNative: 'Tiếng Việt', apiName: 'Vietnamese', required: true },
  { code: 'en', nameVi: 'Tiếng Anh', nameNative: 'English', apiName: 'English' },
  { code: 'ja', nameVi: 'Tiếng Nhật', nameNative: '日本語', apiName: 'Japanese' },
  { code: 'ko', nameVi: 'Tiếng Hàn', nameNative: '한국어', apiName: 'Korean' },
  { code: 'zh', nameVi: 'Tiếng Trung', nameNative: '中文', apiName: 'Simplified Chinese' },
  { code: 'fr', nameVi: 'Tiếng Pháp', nameNative: 'Français', apiName: 'French' },
];

export const ENABLED_LANGUAGES_KEY = 'stu_enabled_languages';
export const LANGUAGES_CHANGED_EVENT = 'stu:languages-changed';

const DEFAULT_ENABLED: ManagedLanguageCode[] = ['vi', 'en', 'ja', 'ko', 'zh', 'fr'];

export function getEnabledLanguages(): ManagedLanguageCode[] {
  try {
    const raw = localStorage.getItem(ENABLED_LANGUAGES_KEY);
    if (!raw) return DEFAULT_ENABLED;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_ENABLED;
    const valid = MANAGED_LANGUAGES.map((l) => l.code);
    const filtered = parsed.filter((c): c is ManagedLanguageCode => valid.includes(c));
    if (!filtered.includes('vi')) filtered.unshift('vi');
    return Array.from(new Set(filtered));
  } catch {
    return DEFAULT_ENABLED;
  }
}

export function setEnabledLanguages(codes: ManagedLanguageCode[]): ManagedLanguageCode[] {
  const next = Array.from(new Set<ManagedLanguageCode>(['vi', ...codes]));
  try {
    localStorage.setItem(ENABLED_LANGUAGES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(LANGUAGES_CHANGED_EVENT));
  }
  return next;
}

export function toggleManagedLanguage(code: ManagedLanguageCode): ManagedLanguageCode[] {
  if (code === 'vi') return getEnabledLanguages();
  const current = getEnabledLanguages();
  const exists = current.includes(code);
  const next = exists ? current.filter((c) => c !== code) : [...current, code];
  return setEnabledLanguages(next);
}

export function useEnabledLanguages(): ManagedLanguageCode[] {
  const [enabled, setEnabled] = useState<ManagedLanguageCode[]>(() => getEnabledLanguages());

  useEffect(() => {
    const sync = () => setEnabled(getEnabledLanguages());
    const onStorage = (e: StorageEvent) => {
      if (e.key === ENABLED_LANGUAGES_KEY) sync();
    };
    window.addEventListener(LANGUAGES_CHANGED_EVENT, sync);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(LANGUAGES_CHANGED_EVENT, sync);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  return enabled;
}
