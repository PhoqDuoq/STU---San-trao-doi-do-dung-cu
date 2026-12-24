import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { publicApi, type Envelope } from '@/shared/api';
import { saveSession, type AuthResult } from './client';

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
type GoogleId = { initialize(o: object): void; renderButton(el: HTMLElement, o: object): void };
const gsi = () => (window as unknown as { google?: { accounts: { id: GoogleId } } }).google?.accounts.id;

/**
 * Nút Google chính thức (Google Identity Services). Có tài khoản: đăng nhập luôn; chưa có: máy chủ gửi liên kết đăng ký.
 * Ẩn hẳn khi chưa cấu hình VITE_GOOGLE_CLIENT_ID.
 */
export function GoogleButton({
  text,
  target,
  onBanned,
}: {
  text: 'signin_with' | 'signup_with';
  target: string;
  onBanned?: (message: string, code?: number) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const handle = useRef<(idToken: string) => void>(() => undefined);
  handle.current = async idToken => {
    setError('');
    try {
      const { data } = await publicApi.post<Envelope<AuthResult>>('/api/v1/auth/google', { idToken });
      if (data.data?.accessToken) {
        saveSession(data.data);
        window.dispatchEvent(new Event('stu:session-changed'));
        navigate(target, { replace: true });
        return;
      }
      navigate('/register', { state: { sentTo: data.data?.signupEmail } });
    } catch (cause) {
      const body = axios.isAxiosError(cause) ? cause.response?.data : undefined;
      if (axios.isAxiosError(cause) && cause.response?.status === 403 && onBanned)
        return onBanned(String(body?.message || ''), body?.code);
      // Các lỗi Google của máy chủ đã là câu tiếng Việt cho người dùng (sai token, không phải email trường, chưa cấu hình).
      setError(
        [400, 1003].includes(body?.code) && typeof body?.message === 'string'
          ? body.message
          : 'Chưa đăng nhập được bằng Google. Thử lại sau.',
      );
    }
  };
  useEffect(() => {
    if (!CLIENT_ID) return;
    const render = () => {
      const id = gsi();
      if (!id || !box.current) return;
      id.initialize({ client_id: CLIENT_ID, hd: 'student.stu.edu.vn', callback: (r: { credential: string }) => handle.current(r.credential) });
      id.renderButton(box.current, {
        text,
        width: Math.min(box.current.offsetWidth || 380, 400),
        size: 'large',
        shape: 'rectangular',
        logo_alignment: 'center',
        locale: 'vi',
      });
    };
    if (gsi()) {
      render();
      return;
    }
    let script = document.querySelector<HTMLScriptElement>('script[data-gsi]');
    if (!script) {
      script = Object.assign(document.createElement('script'), {
        src: 'https://accounts.google.com/gsi/client',
        async: true,
      });
      script.dataset.gsi = '';
      document.head.appendChild(script);
    }
    script.addEventListener('load', render);
    return () => script?.removeEventListener('load', render);
  }, [text]);
  if (!CLIENT_ID) return null;
  return (
    <>
      <p className="auth-or">
        <span>hoặc</span>
      </p>
      <div ref={box} className="auth-google" />
      {error && (
        <p role="alert" className="auth-alert">
          {error}
        </p>
      )}
    </>
  );
}
