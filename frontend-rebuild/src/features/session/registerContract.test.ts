import { expect, it } from 'vitest';
import { AxiosError } from 'axios';
import { loginIdError, registerSchema, registrationError } from './registerContract';
const valid = { fullName: ' Nguyễn Văn An ', email: ' DH52001234@student.stu.edu.vn ', password: ' abcde ', studentCode: '', phone: '', birthDate: '2004-05-06', citizenId: '079204001234', permanentAddress: '180 Cao Lỗ' };
it.each([{ password: '12345' }, { password: 'x'.repeat(51) }, { password: '      ' }, { email: 'bad' }, { fullName: ' ' }, { fullName: 'x'.repeat(151) }, { studentCode: '1234' }, { studentCode: 'abc_def' }, { studentCode: 'x'.repeat(21) }, { phone: '84912345678' }, { phone: '0912 345 678' }, { birthDate: '' }, { birthDate: '2999-01-01' }, { citizenId: '12345678901' }, { citizenId: '' }, { permanentAddress: ' ' }])('rejects contract violation %j', patch => {
  expect(registerSchema.safeParse({ ...valid, ...patch }).success).toBe(false);
});
it.each(['123456', 'x'.repeat(50)])('accepts password DTO boundary', password => {
  expect(registerSchema.safeParse({ ...valid, password }).success).toBe(true);
});
const failed = (status: number, data: unknown) => new AxiosError('Fixture', undefined, undefined, undefined, { status, data } as never);
it('maps duplicate email and student code without exposing raw server diagnostics', () => {
  expect(registrationError(failed(409, { code: 1002 })).field).toBe('email');
  expect(registrationError(failed(409, { code: 1009 })).field).toBe('studentCode');
  expect(registrationError(failed(400, { code: 1012, message: 'raw' })).message).toContain('hết hạn');
  expect(registrationError(failed(500, { message: 'SQL password=private' })).message).not.toContain('private');
});
it('accepts only RegisterRequest fields from server validation errors', () => {
  expect(registrationError(failed(400, { data: { email: 'Invalid', roles: 'internal' } })).fields).toEqual({ email: expect.any(String) });
});
it('login field accepts student code or any valid email (staff accounts)', () => {
  expect(loginIdError('DH52001234')).toBe('');
  expect(loginIdError(' dh52001234@student.stu.edu.vn ')).toBe('');
  expect(loginIdError('')).not.toBe('');
  expect(loginIdError('ab')).not.toBe('');
  expect(loginIdError('admin@stu.test')).toBe('');
  expect(loginIdError('an@')).not.toBe('');
});
