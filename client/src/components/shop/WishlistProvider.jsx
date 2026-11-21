import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import { useAuth } from '@/context/auth';
import { WishlistContext } from '@/context/wishlist';
import { apiGet, apiSend } from '@/lib/api';

const NONE = new Set();

/*
  Holds the set of saved product ids for the signed-in user, so every heart on every
  page agrees. Toggling is optimistic: the heart flips at once, and flips back
  (with a short message) if the server refuses.

  The ids are stored together with the user they belong to, so after someone signs
  out or another user signs in, the old set is never used. No effect has to clear it.
  shortcut: if loading the list fails, hearts stay empty until the next page load.
*/
export default function WishlistProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const navigate = useNavigate();
  const location = useLocation();

  const [state, setState] = useState({ forUser: null, ids: NONE });
  const [message, setMessage] = useState('');
  const timer = useRef(0);

  useEffect(() => {
    if (userId === null) return undefined;
    const controller = new AbortController();

    apiGet('/api/wishlist', controller.signal)
      .then(({ ids }) => setState({ forUser: userId, ids: new Set(ids) }))
      .catch(() => {}); // aborted, or the server is down: hearts stay empty

    return () => controller.abort();
  }, [userId]);

  const loaded = userId !== null && state.forUser === userId;
  const ids = loaded ? state.ids : NONE;

  const toggle = useCallback(
    async (productId) => {
      if (userId === null) {
        navigate('/login', { state: { from: location } });
        return;
      }

      const had = ids.has(productId);
      const apply = (present) =>
        setState((current) => {
          const next = new Set(current.forUser === userId ? current.ids : []);
          if (present) next.add(productId);
          else next.delete(productId);
          return { forUser: userId, ids: next };
        });

      apply(!had);
      try {
        await apiSend(had ? 'DELETE' : 'PUT', `/api/wishlist/${productId}`);
      } catch (error) {
        apply(had); // roll back
        setMessage(error.message);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setMessage(''), 4000);
      }
    },
    [userId, ids, navigate, location],
  );

  const value = useMemo(() => ({ ids, loaded, toggle }), [ids, loaded, toggle]);

  return (
    <WishlistContext.Provider value={value}>
      {children}
      {message && (
        <p
          role="alert"
          className="fixed inset-x-4 bottom-4 z-50 bg-ink px-4 py-3 text-small text-ivory sm:right-auto sm:max-w-sm"
        >
          {message}
        </p>
      )}
    </WishlistContext.Provider>
  );
}
