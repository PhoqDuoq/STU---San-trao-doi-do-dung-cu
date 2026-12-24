import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it } from 'vitest';
import { errorText } from './api';

const withResponse = (status: number, data: unknown) => new AxiosError('x', String(status), undefined, undefined, {
  status, statusText: '', headers: {}, config: { headers: new AxiosHeaders() }, data,
});

describe('errorText', () => {
  it('ưu tiên câu báo của server, kể cả lỗi 5xx', () => {
    expect(errorText(withResponse(503, { success: false, message: 'Chưa khoá được tài khoản' }))).toBe('Chưa khoá được tài khoản');
  });

  it('không hiện tên mã HTTP của Spring khi dịch vụ phía sau tắt', () => {
    expect(errorText(withResponse(500, { status: 500, error: 'Internal Server Error', path: '/api/v1/listings/1/moderate' }))).toMatch(/tạm ngừng/);
    expect(errorText(withResponse(400, { error: 'Thiếu tham số' }))).toBe('Thiếu tham số');
  });
});
