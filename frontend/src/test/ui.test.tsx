import { createRef } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/Dialog';
import { Drawer, DrawerContent, DrawerTrigger } from '@/components/ui/Drawer';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/Tabs';
import { Table, TableHeader, TableHead, TableBody, TableRow, TableCell } from '@/components/ui/Table';
import { Pagination } from '@/components/ui/Pagination';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Spinner } from '@/components/ui/Spinner';
import { ToastProvider } from '@/contexts/ToastContext';
import { useToast } from '@/hooks/useToast';

describe('Shared UI behavior', () => {
  it('keeps native button props/ref and prevents a second submit while pending', async () => {
    const clicked = vi.fn(); const ref = createRef<HTMLButtonElement>();
    const view = render(<Button ref={ref} type="submit" onClick={clicked}>Lưu</Button>);
    expect(ref.current).toHaveAttribute('type', 'submit');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    expect(clicked).toHaveBeenCalledTimes(1);
    view.rerender(<Button isLoading onClick={clicked}>Lưu</Button>);
    await userEvent.click(screen.getByRole('button'));
    expect(clicked).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button')).toHaveAttribute('aria-busy', 'true');
  });
  it('gives repeated labels unique ids and connects server error/helper descriptions', () => {
    render(<><Input label="Tên" error="Vui lòng nhập tên" /><Input label="Tên" helperText="Tên hiển thị" /></>);
    const inputs = screen.getAllByRole('textbox');
    expect(inputs[0].id).not.toBe(inputs[1].id);
    expect(inputs[0]).toHaveAccessibleName('Tên');
    expect(inputs[0]).toHaveAccessibleDescription('Vui lòng nhập tên');
    expect(inputs[0]).toHaveAttribute('aria-invalid', 'true');
    expect(inputs[1]).toHaveAccessibleDescription('Tên hiển thị');
  });
  it('forwards field refs and merges caller descriptions', () => {
    const ref = createRef<HTMLInputElement>();
    render(<><p id="extra">Thông tin bổ sung</p><Input ref={ref} label="Email" error="Email sai" aria-describedby="extra" /></>);
    expect(ref.current).toHaveAccessibleDescription('Thông tin bổ sung Email sai');
  });
  it('keeps textarea and native select operable with validation/disabled semantics', async () => {
    render(<><Textarea label="Mô tả" error="Cần mô tả" /><Select label="Danh mục" defaultValue=""><option value="">Chọn</option><option value="books">Giáo trình</option></Select><Select label="Không khả dụng" disabled><option>Khóa</option></Select></>);
    await userEvent.type(screen.getByLabelText('Mô tả'), 'Giáo trình còn tốt');
    await userEvent.selectOptions(screen.getByLabelText('Danh mục'), 'books');
    expect(screen.getByLabelText('Danh mục')).toHaveValue('books');
    expect(screen.getByLabelText('Mô tả')).toHaveAccessibleDescription('Cần mô tả');
    expect(screen.getByLabelText('Không khả dụng')).toBeDisabled();
  });
  for (const kind of ['dialog', 'drawer'] as const) {
    it(`${kind} traps focus, closes on Escape and restores trigger focus`, async () => {
      const Root = kind === 'dialog' ? Dialog : Drawer;
      const Trigger = kind === 'dialog' ? DialogTrigger : DrawerTrigger;
      const Content = kind === 'dialog' ? DialogContent : DrawerContent;
      render(<><button>Ngoài</button><Root><Trigger asChild><Button>Mở</Button></Trigger><Content title="Xác nhận" description="Kiểm tra thông tin"><Input label="Ghi chú" /><Button>Lưu</Button></Content></Root></>);
      const trigger = screen.getByRole('button', { name: 'Mở' });
      await userEvent.click(trigger);
      expect(screen.getByRole('dialog')).toHaveAccessibleName('Xác nhận');
      expect(screen.getByRole('dialog')).toHaveAccessibleDescription('Kiểm tra thông tin');
      for (let i = 0; i < 6; i++) { await userEvent.tab(); expect(screen.getByRole('dialog')).toContainElement(document.activeElement as HTMLElement); }
      await userEvent.keyboard('{Escape}');
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(trigger).toHaveFocus();
    });
  }
  it('tabs support arrow navigation and expose selected panel', async () => {
    render(<Tabs defaultValue="one"><TabsList aria-label="Nội dung"><TabsTrigger value="one">Một</TabsTrigger><TabsTrigger value="two">Hai</TabsTrigger><TabsTrigger value="three" disabled>Ba</TabsTrigger></TabsList><TabsContent value="one">Nội dung một</TabsContent><TabsContent value="two">Nội dung hai</TabsContent></Tabs>);
    screen.getByRole('tab', { name: 'Một' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Hai' })).toHaveFocus();
    expect(screen.getByRole('tab', { name: 'Hai' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Nội dung hai');
  });
  it('pagination emits API zero-based index and disables boundaries/empty results', async () => {
    const change = vi.fn(); const view = render(<Pagination page={0} totalPages={3} onPageChange={change} />);
    expect(screen.getByRole('button', { name: 'Trang trước' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Trang sau' }));
    expect(change).toHaveBeenCalledWith(1);
    view.rerender(<Pagination page={2} totalPages={3} onPageChange={change} />);
    expect(screen.getByRole('button', { name: 'Trang sau' })).toBeDisabled();
    view.rerender(<Pagination page={0} totalPages={0} onPageChange={change} />);
    expect(screen.getByText('Chưa có trang')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Trang sau' })).toBeDisabled();
  });
  it('table provides caption, column scope and a keyboard-accessible scroll region', () => {
    render(<Table caption="Hóa đơn"><TableHeader><TableRow><TableHead aria-sort="ascending">Mã</TableHead></TableRow></TableHeader><TableBody><TableRow><TableCell>INV</TableCell></TableRow></TableBody></Table>);
    expect(screen.getByRole('table')).toHaveAccessibleName('Hóa đơn');
    expect(screen.getByRole('columnheader')).toHaveAttribute('scope', 'col');
    expect(screen.getByRole('region')).toHaveAttribute('tabindex', '0');
  });
  it('distinguishes empty, error/retry and loading announcements', async () => {
    const retry = vi.fn();
    render(<><EmptyState title="Chưa có tin" description="Hãy thử danh mục khác" /><ErrorState onRetry={retry} /><Spinner text="Đang tải tin" /></>);
    expect(screen.getByRole('alert')).toHaveTextContent('Không tải được dữ liệu');
    expect(screen.getByRole('status')).toHaveTextContent('Đang tải tin');
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' })); expect(retry).toHaveBeenCalledOnce();
  });
  it('toast retains the legacy API, announces once and pauses dismissal while interacting', () => {
    vi.useFakeTimers();
    function Demo() { const { toast } = useToast(); return <Button onClick={() => toast.success('Đã lưu')}>Lưu</Button>; }
    const view = render(<ToastProvider><Demo /></ToastProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    expect(screen.getAllByRole('status')).toHaveLength(1);
    const close = screen.getByRole('button', { name: 'Đóng thông báo' });
    fireEvent.focus(close);
    act(() => vi.advanceTimersByTime(6000));
    expect(screen.getByText('Đã lưu')).toBeVisible();
    fireEvent.blur(close);
    act(() => vi.advanceTimersByTime(4000));
    expect(screen.queryByText('Đã lưu')).not.toBeInTheDocument();
    view.unmount(); vi.useRealTimers();
  });
});
