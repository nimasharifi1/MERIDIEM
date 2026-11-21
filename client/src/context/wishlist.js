import { createContext, useContext } from 'react';

// The provider component lives in components/shop/WishlistProvider.jsx.
// Kept in a separate file so each file exports either components or helpers, not both.
export const WishlistContext = createContext(null);

/*
  const { ids, loaded, toggle } = useWishlistContext()
   - ids:    a Set of saved product ids (empty when signed out)
   - loaded: true once the server's list has arrived
   - toggle: toggle(productId) saves or removes; signed-out visitors are sent to sign in
  Components normally use lib/useWishlist.js, which wraps this for one product.
*/
export function useWishlistContext() {
  const context = useContext(WishlistContext);
  if (!context)
    throw new Error(
      'useWishlistContext must be used inside <WishlistProvider>',
    );
  return context;
}
