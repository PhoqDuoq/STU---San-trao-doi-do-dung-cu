import { expect, it } from 'vitest';
import { AxiosError } from 'axios';
import { registerPayload, registerSchema, registrationError } from './registerContract';
const valid = { fullName: ' Nguyễn Văn An ', email: ' SV@Example.com ', password: ' abcde ', studentCode: '', phone: '' };
it('normalizes identifiers, preserves password, omits empty optionals and unknown role', () => {
  expect(registerPayload({ ...valid, roles: ['ADMIN'], verificationStatus: 'VERIFIED' })).toEqual({ fullName: 'Nguyễn Văn An', email: 'sv@example.com', password: ' abcde ' });
});
it('supports optional DTO fields without creating verification claims', () => {
  expect(registerPayload({ ...valid, studentCode: ' dh52001234 ', phone: '+84912345678' })).toMatchObject({ studentCode: 'DH52001234', phone: '+84912345678' });
});
it.each([{ password: '12345' }, { password: 'x'.repeat(51) }, { password: '      ' }, { email: 'bad' }, { fullName: ' ' }, { fullName: 'x'.repeat(151) }, { studentCode: '1234' }, { studentCode: 'abc_def' }, { studentCode: 'x'.repeat(21) }, { phone: '84912345678' }, { phone: '0912 345 678' }])('rejects contract violation %j', patch => {
  expect(registerSchema.safeParse({ ...valid, ...patch }).success).toBe(false);
});
it.each(['123456', 'x'.repeat(50)])('accepts password DTO boundary', password => {
  expect(registerSchema.safeParse({ ...valid, password }).success).toBe(true);
});
const failed = (status: number, data: unknown) => new AxiosError('Fixture', undefined, undefined, undefined, { status, data } as never);
it('maps duplicate email and student code without exposing raw server diagnostics', () => {
  expect(registrationError(failed(409, { code: 1002 })).field).toBe('email');
  expect(registrationError(failed(409, { code: 1009 })).field).toBe('studentCode');
  expect(registrationError(failed(500, { message: 'SQL password=private' })).message).not.toContain('private');
});
it('accepts only RegisterRequest fields from server validation errors', () => {
  expect(registrationError(failed(400, { data: { email: 'Invalid', roles: 'internal' } })).fields).toEqual({ email: expect.any(String) });
});
