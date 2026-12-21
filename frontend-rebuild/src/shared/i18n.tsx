import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import '@/i18n/config';

export { LanguageSwitcher, VietnamFlag, UkFlag } from './LanguageSwitcher';

export type Language = 'vi' | 'en';

export function I18nProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

export function useI18n() {
  const { i18n } = useTranslation();
  const lang: Language = (i18n.language || 'vi').startsWith('en') ? 'en' : 'vi';
  const setLang = (next: Language) => {
    void i18n.changeLanguage(next);
  };
  const toggleLang = () => {
    void i18n.changeLanguage(lang === 'vi' ? 'en' : 'vi');
  };
  const t = (vi: string, en: string) => (lang === 'en' ? en : vi);
  return { lang, setLang, toggleLang, t };
}

const CATEGORY_KEY_MAP: Record<string, string> = {
  'đồ dùng học tập': 'categories.studySupplies',
  'đồ dùng sinh hoạt': 'categories.dailyEssentials',
  'giáo trình và tài liệu': 'categories.textbooks',
  'giáo trình & tài liệu': 'categories.textbooks',
  'thiết bị công nghệ': 'categories.electronics',
  'điện tử & công nghệ': 'categories.electronics',
  'đồ gia dụng': 'categories.homeEssentials',
  'đồ dùng phòng trọ': 'categories.dormEssentials',
  'nội thất': 'categories.furniture',
  'dụng cụ thí nghiệm': 'categories.labEquipment',
  'dụng cụ kỹ thuật': 'categories.engineeringTools',
  'sách & giáo trình': 'categories.books',
  'phụ kiện': 'categories.accessories',
  'thể thao': 'categories.sports',
  'khác': 'categories.other',
};

export function translateCategoryName(
  name: string | undefined | null,
  langOrT: string | ((key: string) => string)
): string {
  if (!name) {
    if (typeof langOrT === 'function') return langOrT('common.uncategorized');
    return langOrT === 'en' ? 'Uncategorized' : 'Chưa phân loại';
  }
  const key = CATEGORY_KEY_MAP[name.trim().toLocaleLowerCase('vi')];
  if (typeof langOrT === 'function') {
    return key ? langOrT(key) : name;
  }
  if (langOrT !== 'en') return name;
  const enFallback: Record<string, string> = {
    'categories.studySupplies': 'Study supplies',
    'categories.dailyEssentials': 'Daily essentials',
    'categories.textbooks': 'Textbooks & notes',
    'categories.electronics': 'Electronics & tech',
    'categories.homeEssentials': 'Home essentials',
    'categories.dormEssentials': 'Dorm essentials',
    'categories.furniture': 'Furniture',
    'categories.labEquipment': 'Lab equipment',
    'categories.engineeringTools': 'Engineering tools',
    'categories.books': 'Books & textbooks',
    'categories.accessories': 'Accessories',
    'categories.sports': 'Sports',
    'categories.other': 'Other',
  };
  return key ? enFallback[key] || name : name;
}
