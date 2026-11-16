import { useState, type FormEvent } from 'react';
import type { Category } from '@/api/marketplaceApi';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { conditionLabels } from './ProductGrid';
export function ListingFilters({ params, categories, apply }: { params: URLSearchParams; categories: Category[]; apply: (next: URLSearchParams) => void }) {
  const [error, setError] = useState('');
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const data = new FormData(e.currentTarget);
    const min = String(data.get('minPrice') || ''); const max = String(data.get('maxPrice') || '');
    if (min && max && Number(min) > Number(max)) { setError('Giá tối đa phải lớn hơn hoặc bằng giá tối thiểu.'); return; }
    setError(''); const next = new URLSearchParams(params);
    for (const key of ['categoryId', 'minPrice', 'maxPrice', 'condition']) { const value = String(data.get(key) || ''); if (value) next.set(key, value); else next.delete(key); }
    next.delete('page'); apply(next);
  }
  return <form onSubmit={submit} className="space-y-5"><Select label="Danh mục" name="categoryId" defaultValue={params.get('categoryId') || ''}><option value="">Tất cả danh mục</option>{categories.filter(c => c.isActive).map(c => <option key={c.id} value={c.id}>{c.parentId ? '— ' : ''}{c.name}</option>)}</Select><fieldset className="space-y-3"><legend className="text-sm font-semibold">Khoảng giá (VNĐ)</legend><Input label="Giá từ" name="minPrice" type="number" min="0" max="999999999999" step="1" defaultValue={params.get('minPrice') || ''} /><Input label="Giá đến" name="maxPrice" type="number" min="0" max="999999999999" step="1" defaultValue={params.get('maxPrice') || ''} error={error} /></fieldset><Select label="Tình trạng" name="condition" defaultValue={params.get('condition') || ''}><option value="">Tất cả tình trạng</option>{Object.entries(conditionLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select><Button type="submit" className="w-full">Áp dụng bộ lọc</Button><Button type="button" variant="ghost" className="w-full" onClick={() => apply(new URLSearchParams())}>Xóa bộ lọc và tìm kiếm</Button></form>;
}
