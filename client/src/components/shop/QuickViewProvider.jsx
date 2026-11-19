import { useCallback, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';

import QuickView from '@/components/shop/QuickView';
import { QuickViewContext } from '@/context/quickView';

/*
  Renders ONE quick view for the whole site. Any product card calls
  openQuickView(product, buttonElement); the element is where focus returns on close.

  Like the mobile menu, it remembers which page it was opened on: if the page
  changes (a link inside it, or the browser Back button) it counts as closed.
*/
export default function QuickViewProvider({ children }) {
  const { pathname } = useLocation();
  const [product, setProduct] = useState(null);
  const [openedOn, setOpenedOn] = useState(null);
  const returnFocusRef = useRef(null);

  const open = openedOn === pathname;

  const openQuickView = useCallback(
    (item, trigger) => {
      returnFocusRef.current = trigger ?? null;
      setProduct(item);
      setOpenedOn(pathname);
    },
    [pathname],
  );

  const close = useCallback(() => setOpenedOn(null), []);

  const value = useMemo(() => ({ openQuickView }), [openQuickView]);

  return (
    <QuickViewContext.Provider value={value}>
      {children}
      <QuickView
        open={open}
        onClose={close}
        product={product}
        returnFocusRef={returnFocusRef}
      />
    </QuickViewContext.Provider>
  );
}
