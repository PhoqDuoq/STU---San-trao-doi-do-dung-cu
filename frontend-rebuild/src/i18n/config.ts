// Khởi tạo đa ngôn ngữ. Tiếng Việt nằm trong locales/vi.json; ngôn ngữ khác do Gemini dịch và lưu ở localStorage.
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import vi from '@/locales/vi.json';
import { getCachedBundle } from './geminiTranslator';

export const LANGUAGE_STORAGE_KEY = 'stu_lang';
export type SupportedLanguage = 'vi' | 'en' | 'ja' | 'ko' | 'zh' | 'fr';

const SUPPORTED_CODES: SupportedLanguage[] = ['vi', 'en', 'ja', 'ko', 'zh', 'fr'];

function getInitialLanguage(): SupportedLanguage {
  try {
    const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY) as SupportedLanguage | null;
    if (saved && SUPPORTED_CODES.includes(saved)) return saved;
  } catch {
    // Ignore storage errors
  }
  return 'vi';
}

const initialLang = getInitialLanguage();
const resources: Record<string, { translation: Record<string, unknown> }> = {
  vi: { translation: vi },
};

// Restore cached translation bundle immediately on page reload (F5)
if (initialLang !== 'vi') {
  const cached = getCachedBundle(initialLang);
  if (cached) {
    resources[initialLang] = { translation: cached };
  }
}

void i18n.use(initReactI18next).init({
  resources,
  lng: resources[initialLang] ? initialLang : 'vi',
  fallbackLng: 'vi',
  interpolation: {
    escapeValue: false, // React already escapes values
  },
});

i18n.on('languageChanged', (lng) => {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lng;
  }
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, lng);
  } catch {
    // Ignore storage errors
  }
});

if (typeof document !== 'undefined') {
  document.documentElement.lang = i18n.language;
}

export default i18n;
