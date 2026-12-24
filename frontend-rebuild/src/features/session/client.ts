import axios, { type InternalAxiosRequestConfig } from 'axios';
import { publicApi, type Envelope } from '@/shared/api';
export interface SessionUser { id: number; fullName: string; email?: string; avatarUrl?: string | null; roles: string[]; verificationStatus: string; accountStatus: string }
/** Mã lỗi ACCOUNT_DEACTIVATED của server: chủ tài khoản tự ngừng hoạt động (khác khoá vì vi phạm). */
export const ACCOUNT_DEACTIVATED = 1016;
export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  user: SessionUser;
  tokenType: string;
  expiresIn: number;
  verificationEmailSent?: boolean;
  verificationMessage?: string;
  /** Đăng nhập Google khi chưa có tài khoản: không có token, chỉ báo email đã được gửi liên kết đăng ký. */
  signupEmail?: string;
}
// Generation changes on login/logout or credentials replaced by another tab.
let generation = 0;
let credentials = '';
const fingerprint = () => JSON.stringify([localStorage.getItem('accessToken'), localStorage.getItem('refreshToken')]);
export function sessionGeneration() {
  const next = fingerprint();
  if (next !== credentials) { credentials = next; generation++; }
  return generation;
}
export function isCurrentSession(origin: number) { return sessionGeneration() === origin; }
function writeSession(data: AuthResult) {
  localStorage.setItem('accessToken', data.accessToken);
  if (data.refreshToken) localStorage.setItem('refreshToken', data.refreshToken);
  localStorage.setItem('user', JSON.stringify(data.user));
  credentials = fingerprint();
}
export function saveSession(data: AuthResult) { sessionGeneration(); generation++; writeSession(data); }
export function clearSession(origin?: number) {
  if (origin !== undefined && !isCurrentSession(origin)) return;
  generation++;
  for (const key of ['accessToken', 'refreshToken', 'user']) localStorage.removeItem(key);
  credentials = fingerprint();
  window.dispatchEvent(new Event('stu:session-expired'));
}
const stale = () => new axios.CanceledError('Session changed; request discarded.');
export const protectedApi = axios.create({ baseURL: import.meta.env.VITE_API_BASE_URL || '', timeout: 15000 });
type RetryConfig = InternalAxiosRequestConfig & { _retry?: boolean; _sessionGeneration?: number };
protectedApi.interceptors.request.use(config => {
  const bound = config as RetryConfig;
  if (bound._sessionGeneration === undefined) bound._sessionGeneration = sessionGeneration();
  if (!isCurrentSession(bound._sessionGeneration)) throw stale();
  const token = localStorage.getItem('accessToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  else config.headers.delete('Authorization');
  return config;
}, undefined, { synchronous: true });
let refresh: { origin: number; promise: Promise<string> } | null = null;
protectedApi.interceptors.response.use(response => {
  const origin = (response.config as RetryConfig)._sessionGeneration;
  if (origin !== undefined && !isCurrentSession(origin)) throw stale();
  return response;
}, async (error: unknown) => {
  if (!axios.isAxiosError(error) || !error.config) throw error;
  const config = error.config as RetryConfig;
  const origin = config._sessionGeneration;
  if (origin === undefined || !isCurrentSession(origin)) throw stale();
  if (error.response?.status !== 401) throw error; // Never retry ambiguous network/5xx writes.
  if (config._retry) { clearSession(origin); throw error; }
  config._retry = true;
  const latest = localStorage.getItem('accessToken');
  if (latest && config.headers.Authorization !== `Bearer ${latest}`) return protectedApi(config);
  if (!refresh || refresh.origin !== origin) {
    const promise = (async () => {
      const token = localStorage.getItem('refreshToken');
      if (!token) { clearSession(origin); throw error; }
      try {
        const response = await publicApi.post<Envelope<AuthResult>>('/api/v1/auth/refresh', { refreshToken: token });
        if (!isCurrentSession(origin)) throw stale();
        if (!response.data.success || !response.data.data?.accessToken) {
          clearSession(origin); throw new Error('Session expired.');
        }
        // Rotation belongs to this generation; it is not a new login.
        writeSession(response.data.data);
        return response.data.data.accessToken;
      } catch (cause) {
        if (!isCurrentSession(origin)) throw stale();
        if (axios.isAxiosError(cause) && [400, 401, 403].includes(cause.response?.status || 0)) clearSession(origin);
        throw cause;
      }
    })();
    const flight = { origin, promise };
    refresh = flight;
    void promise.finally(() => { if (refresh === flight) refresh = null; }).catch(() => undefined);
  }
  await refresh.promise;
  if (!isCurrentSession(origin)) throw stale();
  return protectedApi(config);
});
const SAFE_RETURN_PATH_RE =
  /^\/(?:listings(?:\/[A-Za-z0-9_-]+(?:\/edit)?)?\/?|sellers\/[A-Za-z0-9_-]+\/?|my-listings\/?|chat(?:\/[A-Za-z0-9_-]+)?\/?|account(?:\/profile)?\/?|favorites\/?|moderator(?:\/[A-Za-z0-9_-]+)*\/?|admin\/?)?$/;

export function safeReturn(value: string | null): string {
  if (!value || typeof value !== 'string') return '/favorites';
  if (value.trim() !== value || /[\u0000-\u001f\u007f\\#]/.test(value)) return '/favorites';
  if (!value.startsWith('/') || value.startsWith('//')) return '/favorites';

  const queryIndex = value.indexOf('?');
  const rawPath = queryIndex === -1 ? value : value.slice(0, queryIndex);
  if (rawPath.includes('//') || /%2e|%2f|%5c/i.test(rawPath)) return '/favorites';

  for (const segment of rawPath.split('/').slice(1)) {
    if (segment === '.' || segment === '..') return '/favorites';
    try {
      const decoded = decodeURIComponent(segment);
      if (decoded === '.' || decoded === '..' || decoded.includes('/') || decoded.includes('\\')) {
        return '/favorites';
      }
    } catch {
      return '/favorites';
    }
  }

  try {
    const parsed = new URL(value, 'https://stu.local');
    if (
      parsed.origin !== 'https://stu.local' ||
      parsed.username !== '' ||
      parsed.password !== '' ||
      parsed.hash !== '' ||
      parsed.pathname !== rawPath
    ) {
      return '/favorites';
    }
    return SAFE_RETURN_PATH_RE.test(parsed.pathname) ? value : '/favorites';
  } catch {
    return '/favorites';
  }
}
