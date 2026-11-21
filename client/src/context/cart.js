import { createContext, useContext } from 'react';

// The provider component lives in components/cart/CartProvider.jsx.
// Kept in a separate file so each file exports either components or helpers, not both.
export const CartContext = createContext(null);

/*
  const { cart, itemCount, add, setQuantity, remove, applyCode, removeCode,
          openDrawer, closeDrawer, bagButtonRef } = useCart()
  `cart` is null until the first answer from the server.
  The actions return a promise and throw an ApiError if the server says no.
*/
export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used inside <CartProvider>');
  return context;
}
