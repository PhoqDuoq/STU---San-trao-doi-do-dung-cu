import '@/i18n/config';

/** Tên danh mục trong database (chữ thường) → khoá dịch trong locales/vi.json. */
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

/** Dịch tên danh mục; danh mục admin tự thêm (không có trong bảng trên) giữ nguyên tên. */
export function translateCategoryName(name: string | undefined | null, t: (key: string) => string): string {
  if (!name) return t('common.uncategorized');
  const key = CATEGORY_KEY_MAP[name.trim().toLocaleLowerCase('vi')];
  return key ? t(key) : name;
}
