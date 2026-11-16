import { useEffect, useState, type FormEvent } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
export function SearchBar() {
  const [params] = useSearchParams(); const location = useLocation(); const navigate = useNavigate();
  const current = params.get('keyword') || params.get('search') || ''; const [keyword, setKeyword] = useState(current);
  useEffect(() => setKeyword(current), [current]);
  function submit(e: FormEvent) {
    e.preventDefault(); const next = new URLSearchParams(location.pathname === '/listings' ? params : undefined);
    next.delete('search'); next.delete('page');
    if (keyword.trim()) next.set('keyword', keyword.trim()); else next.delete('keyword');
    navigate(`/listings?${next}`);
  }
  return <form role="search" aria-label="Tìm đồ dùng" onSubmit={submit} className="flex w-full min-w-0 gap-2"><div className="min-w-0 flex-1"><Input aria-label="Tìm đồ dùng" type="search" maxLength={200} placeholder="Tìm giáo trình, laptop, đồ dùng…" value={keyword} onChange={e => setKeyword(e.target.value)} leftIcon={<Search className="h-5 w-5" />} /></div><Button type="submit">Tìm</Button></form>;
}
