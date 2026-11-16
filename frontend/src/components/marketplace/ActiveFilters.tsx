import { X } from 'lucide-react';
import type { Category } from '@/api/marketplaceApi';
import { Button } from '@/components/ui/Button';
import { conditionLabels } from './ProductGrid';
export function ActiveFilters({ params, categories, apply }: {
  params: URLSearchParams;
  categories: Category[];
  apply: (next: URLSearchParams) => void;
}) {
  const labels: Record<string, string> = {
    keyword: 'Từ khóa', search: 'Từ khóa', categoryId: 'Danh mục',
    minPrice: 'Giá từ', maxPrice: 'Giá đến', condition: 'Tình trạng',
  };
  const entries = Object.entries(labels).filter(([key]) => params.has(key));
  if (!entries.length) return null;
  return <div aria-label="Bộ lọc đang áp dụng" className="flex flex-wrap gap-2">
    {entries.map(([key, label]) => {
      const value = params.get(key) || '';
      const display = key === 'categoryId'
        ? categories.find(category => String(category.id) === value)?.name || value
        : key === 'condition' ? conditionLabels[value] || value : value;
      return <Button key={key} variant="outline" className="max-w-full !whitespace-normal text-left text-sm"
        aria-label={`Bỏ ${label.toLowerCase()}: ${display}`}
        onClick={() => {
          const next = new URLSearchParams(params);
          next.delete(key); next.delete('page'); apply(next);
        }}>
        <span className="min-w-0 break-words">{label}: {display}</span>
        <X aria-hidden="true" className="ml-2 h-4 w-4 shrink-0" />
      </Button>;
    })}
  </div>;
}
