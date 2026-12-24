// Hook tải dữ liệu: trả về data/error/loading, retry() để tải lại, tự huỷ khi rời trang.
import { useEffect, useState } from 'react';
import { errorText } from './api';
export function useResource<T>(load: (signal: AbortSignal) => Promise<T>) {
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: true });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController(); setState({ loading: true });
    load(controller.signal).then(data => { if (!controller.signal.aborted) setState({ data, loading: false }); })
      .catch(error => { if (!controller.signal.aborted) setState({ error: errorText(error), loading: false }); });
    return () => controller.abort();
  }, [load, attempt]);
  return { ...state, retry: () => setAttempt(n => n + 1) };
}
