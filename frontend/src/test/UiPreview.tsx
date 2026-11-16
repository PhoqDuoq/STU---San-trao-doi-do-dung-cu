/** Development/test fixture only; not imported by App or production build. */
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@/index.css';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/Dialog';
import { Drawer, DrawerContent, DrawerTrigger } from '@/components/ui/Drawer';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/Tabs';
import { Table, TableHeader, TableHead, TableBody, TableRow, TableCell } from '@/components/ui/Table';
import { Pagination } from '@/components/ui/Pagination';
import { Spinner } from '@/components/ui/Spinner';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { ToastProvider } from '@/contexts/ToastContext';
import { useToast } from '@/hooks/useToast';
function Preview() {
  const [page, setPage] = useState(0); const { toast } = useToast();
  return <main className="stu-container space-y-8 py-8"><h1 className="text-3xl font-bold text-primary">STU Marketplace · Bộ UI Đợt 1</h1><p className="text-muted">Mẫu component kiểm thử, không phải dữ liệu giao dịch hoặc Dashboard.</p>
    <h2 className="text-xl font-semibold">Component dùng chung</h2>
    <Card><CardHeader><CardTitle>Hành động và trạng thái</CardTitle></CardHeader><CardContent className="flex flex-wrap gap-3">
      <Button>Tiếp tục</Button><Button variant="accent">Đăng tin</Button><Button variant="outline">Quay lại</Button><Button variant="destructive">Xóa</Button><Button disabled>Chưa khả dụng</Button><Button isLoading>Gửi</Button>
      <Badge variant="success">Đã xác minh</Badge><Badge variant="warning">Chờ duyệt</Badge><Badge variant="danger">Bị từ chối</Badge>
    </CardContent></Card>
    <section aria-labelledby="fields" className="grid gap-6 md:grid-cols-2"><h2 id="fields" className="text-xl font-semibold md:col-span-2">Biểu mẫu tiếng Việt</h2>
      <Input label="Tiêu đề đồ dùng" helperText="Đổi giáo trình Giải tích — Nguyễn Thị Ánh, 125.000 ₫" /><Input label="Email" type="email" error="Vui lòng kiểm tra địa chỉ email" />
      <Textarea label="Mô tả" helperText="Tình trạng thực tế của đồ dùng" /><Select label="Danh mục"><option>Giáo trình</option><option>Dụng cụ</option></Select>
      <Input label="Trường bị khóa" disabled value="Không thể chỉnh sửa" /><Input label="Chỉ đọc" readOnly value="STU" />
    </section>
    <section aria-label="Lớp phủ" className="flex flex-wrap gap-3"><Dialog><DialogTrigger asChild><Button>Mở dialog</Button></DialogTrigger><DialogContent title="Kiểm tra thông tin" description="Đây là cửa sổ kiểm thử bàn phím."><Input label="Ghi chú" /><Button className="mt-4">Xác nhận</Button></DialogContent></Dialog>
      <Drawer><DrawerTrigger asChild><Button variant="outline">Mở drawer</Button></DrawerTrigger><DrawerContent title="Bộ lọc" description="Chọn danh mục cần tìm."><Select label="Danh mục trong drawer"><option>Giáo trình</option></Select><Button className="mt-4">Áp dụng</Button></DrawerContent></Drawer>
      <Button onClick={() => toast.success('Đã lưu thông tin kiểm thử')}>Hiện toast</Button>
    </section>
    <Tabs defaultValue="one"><TabsList aria-label="Ví dụ tab"><TabsTrigger value="one">Tin đăng</TabsTrigger><TabsTrigger value="two">Hướng dẫn</TabsTrigger><TabsTrigger value="three" disabled>Đang chuẩn bị</TabsTrigger></TabsList><TabsContent value="one">Nội dung tab tin đăng</TabsContent><TabsContent value="two">Nội dung tab hướng dẫn</TabsContent></Tabs>
    <Table caption="Cấu trúc bảng kiểm thử"><TableHeader><TableRow><TableHead>Thành phần</TableHead><TableHead>Trạng thái</TableHead></TableRow></TableHeader><TableBody><TableRow><TableCell>Hàng kiểm thử</TableCell><TableCell>Đọc được trên điện thoại</TableCell></TableRow></TableBody></Table>
    <Pagination page={page} totalPages={3} onPageChange={setPage} />
    <section aria-label="Tải dữ liệu" className="space-y-3"><Spinner text="Đang tải" /><Skeleton className="h-16 w-full" /></section>
    <EmptyState title="Chưa có tin phù hợp" description="Thử thay đổi bộ lọc." /><ErrorState onRetry={() => toast.info('Đã yêu cầu thử lại')} />
  </main>;
}
const root = document.getElementById('root');
if (!root) throw new Error('Missing preview root');
createRoot(root).render(<ToastProvider><Preview /></ToastProvider>);
