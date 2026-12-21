import axios from 'axios';
import { z } from 'zod';

export const registerSchema = z.object({
  fullName: z.string().trim().min(1, 'Nhập họ và tên.').max(150, 'Họ tên tối đa 150 ký tự.'),
  email: z.string().trim().toLowerCase().min(1, 'Nhập email.').email('Nhập email hợp lệ.').refine(value => value.endsWith('@student.stu.edu.vn'), 'Chỉ chấp nhận email có đuôi @student.stu.edu.vn để đăng ký.'),
  password: z.string().min(6, 'Mật khẩu cần từ 6 đến 50 ký tự.').max(50, 'Mật khẩu tối đa 50 ký tự.').refine(value => /\S/.test(value), 'Mật khẩu không được chỉ chứa khoảng trắng.'),
  studentCode: z.string().trim().toUpperCase().refine(value => value === '' || /^[A-Z0-9]{5,20}$/.test(value), 'Mã sinh viên gồm 5–20 chữ cái hoặc chữ số.').optional(),
  phone: z.string().trim().refine(value => value === '' || /^(0|\+84)[0-9]{9,10}$/.test(value), 'Số điện thoại bắt đầu bằng 0 hoặc +84, sau đó là 9–10 chữ số.').optional(),
});
export type RegisterValues = { fullName: string; email: string; password: string; studentCode: string; phone: string };
export type RegisterPayload = { fullName: string; email: string; password: string; studentCode?: string; phone?: string };
export function registerPayload(values: unknown): RegisterPayload {
  const parsed = registerSchema.parse(values);
  return { fullName: parsed.fullName, email: parsed.email, password: parsed.password, ...(parsed.studentCode ? { studentCode: parsed.studentCode } : {}), ...(parsed.phone ? { phone: parsed.phone } : {}) };
}
export function registrationError(cause: unknown): { message: string; field?: keyof RegisterValues; fields?: Partial<Record<keyof RegisterValues, string>> } {
  if (!axios.isAxiosError(cause)) return { message: 'Chưa xác nhận được kết quả đăng ký. Vui lòng thử đăng nhập trước khi đăng ký lại.' };
  const body: unknown = cause.response?.data;
  const data = body && typeof body === 'object' ? body as Record<string, unknown> : {};
  const status = cause.response?.status;
  if (status === 403 && (typeof data.code !== 'number' || data.success !== false)) {
    return { message: 'Không chuyển được yêu cầu đăng ký qua Gateway (HTTP 403, không có mã lỗi API). Kiểm tra cấu hình proxy/origin của môi trường; đây chưa phải lỗi xác nhận thông tin tài khoản.' };
  }
  if (data.code === 1002) return { field: 'email', message: 'Email đã được đăng ký. Hãy đăng nhập hoặc dùng email khác.' };
  if (data.code === 1009) return { field: 'studentCode', message: 'Mã sinh viên đã được đăng ký. Kiểm tra lại thông tin.' };
  if (cause.response?.status === 400 && data.data && typeof data.data === 'object') {
    const fields: Partial<Record<keyof RegisterValues, string>> = {};
    for (const key of ['fullName', 'email', 'password', 'studentCode', 'phone'] as const) {
      const serverMessage = (data.data as Record<string, unknown>)[key];
      // Display only known Jakarta DTO messages; never surface arbitrary SQL/stack traces.
      const messages: Record<string, string> = {
        'Email cannot be blank': 'Nhập email.', 'Email must be valid format': 'Nhập email hợp lệ.',
        'Only @student.stu.edu.vn email addresses are allowed': 'Chỉ chấp nhận email có đuôi @student.stu.edu.vn để đăng ký.',
        'Password cannot be blank': 'Nhập mật khẩu.', 'Password must be between 6 and 50 characters': 'Mật khẩu cần từ 6 đến 50 ký tự.',
        'Full name cannot be blank': 'Nhập họ và tên.', 'Full name cannot exceed 150 characters': 'Họ tên tối đa 150 ký tự.',
        'Student code must be 5-20 alphanumeric characters, e.g. DH52001234': 'Mã sinh viên gồm 5–20 chữ cái hoặc chữ số.',
        'Phone number must be valid Vietnamese phone format': 'Số điện thoại bắt đầu bằng 0 hoặc +84, sau đó là 9–10 chữ số.',
      };
      if (typeof serverMessage === 'string') fields[key] = messages[serverMessage] || 'Thông tin chưa được máy chủ chấp nhận. Kiểm tra định dạng và độ dài bên dưới.';
    }
    return { message: 'Kiểm tra lại thông tin đăng ký.', fields };
  }
  if (cause.response?.status === 429) return { message: 'Bạn gửi quá nhiều yêu cầu. Chờ một lúc rồi thử lại.' };
  if (cause.response?.status === 403) return { message: 'Máy chủ từ chối đăng ký. Vui lòng liên hệ người quản trị hệ thống.' };
  return { message: 'Chưa xác nhận được kết quả đăng ký. Nếu kết nối bị gián đoạn, hãy thử đăng nhập trước để tránh đăng ký lại tài khoản đã tạo.' };
}
