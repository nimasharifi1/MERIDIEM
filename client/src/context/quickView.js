import { createContext, useContext } from 'react';

// The provider component lives in components/shop/QuickViewProvider.jsx.
// Kept in a separate file so each file exports either components or helpers, not both.
export const QuickViewContext = createContext(null);

/** const { openQuickView } = useQuickView()  →  openQuickView(product, triggerElement) */
export function useQuickView() {
  const context = useContext(QuickViewContext);
  if (!context)
    throw new Error('useQuickView must be used inside <QuickViewProvider>');
  return context;
}
