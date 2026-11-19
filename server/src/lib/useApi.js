import { useEffect, useState } from 'react';
import { apiGet } from '@/lib/api';

/*
  GET a JSON endpoint:  const { data, error, loading, retry } = useApi('/api/home')

   - Pass null to skip the request.
   - `data` keeps the previous result while a NEW path is loading, so a list does
     not flash empty on every filter click. Pages that must not show old data
     (a different product, say) check `loading` first.
   - A request that is no longer wanted is aborted, so a slow old answer can
     never overwrite a newer one.
   - Results are stored with the request they belong to. State is only set in
     the fetch callbacks, never synchronously inside the effect.
*/
export default function useApi(path) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ key: null });
  const key = path === null ? null : `${attempt}:${path}`;

  useEffect(() => {
    if (key === null) return undefined;
    const controller = new AbortController();

    apiGet(path, controller.signal)
      .then((data) => setResult({ key, data }))
      .catch((error) => {
        if (error.name !== 'AbortError') setResult({ key, error });
      });

    return () => controller.abort();
  }, [key, path]);

  const current = result.key === key;

  return {
    data: result.data,
    error: current ? result.error : undefined,
    loading: key !== null && !current,
    retry: () => setAttempt((n) => n + 1),
  };
}
