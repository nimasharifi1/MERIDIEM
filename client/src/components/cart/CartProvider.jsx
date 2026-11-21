import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';

import CartDrawer from '@/components/cart/CartDrawer';
import { useAuth } from '@/context/auth';
import { CartContext } from '@/context/cart';
import { apiGet, apiSend } from '@/lib/api';

/*
  Holds the cart the server last sent, plus whether the drawer is open.
  Every change goes to the server first; the state is replaced by its answer.

  `latest` numbers every request. Only the newest answer is applied, so a slow old
  answer can never overwrite a newer one (for example, when "+" is clicked quickly).

  The drawer remembers which page it was opened on and counts as closed when the
  page changes, like the mobile menu and quick view.
*/
export default function CartProvider({ children }) {
  const { pathname } = useLocation();
  const { ready, user } = useAuth();
  const userId = user?.id ?? null;

  const [state, setState] = useState({ cart: null, error: null });
  const [attempt, setAttempt] = useState(0);
  const [openedOn, setOpenedOn] = useState(null);
  const bagButtonRef = useRef(null);
  const latest = useRef(0);

  // Load at start, and again when someone signs in or out (the server merges
  // a guest's bag into their account on sign-in, so we just ask again).
  useEffect(() => {
    if (!ready) return undefined;
    const controller = new AbortController();
    const id = ++latest.current;

    apiGet('/api/cart', controller.signal)
      .then((cart) => {
        if (id === latest.current) setState({ cart, error: null });
      })
      .catch((error) => {
        if (error.name !== 'AbortError')
          setState((current) => ({ ...current, error }));
      });

    return () => controller.abort();
  }, [ready, userId, attempt]);

  // Errors are thrown to the caller (the button or form), which shows them.
  const send = useCallback(async (method, path, body) => {
    const id = ++latest.current;
    const cart = await apiSend(method, path, body);
    if (id === latest.current) setState({ cart, error: null });
    return cart;
  }, []);

  const open = openedOn === pathname;
  const openDrawer = useCallback(() => setOpenedOn(pathname), [pathname]);
  const closeDrawer = useCallback(() => setOpenedOn(null), []);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  const value = useMemo(
    () => ({
      cart: state.cart,
      error: state.error,
      itemCount: state.cart?.itemCount ?? 0,
      reload,
      add: (variantId, quantity) =>
        send('POST', '/api/cart/items', { variantId, quantity }),
      setQuantity: (variantId, quantity) =>
        send('PATCH', `/api/cart/items/${variantId}`, { quantity }),
      remove: (variantId) => send('DELETE', `/api/cart/items/${variantId}`),
      applyCode: (code) => send('PUT', '/api/cart/discount', { code }),
      removeCode: () => send('DELETE', '/api/cart/discount'),
      openDrawer,
      closeDrawer,
      bagButtonRef,
    }),
    [state, send, reload, openDrawer, closeDrawer],
  );

  return (
    <CartContext.Provider value={value}>
      {children}
      <CartDrawer
        open={open}
        onClose={closeDrawer}
        returnFocusRef={bagButtonRef}
      />
    </CartContext.Provider>
  );
}
