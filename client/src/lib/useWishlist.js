import { useState } from 'react';

/*
  Wishlist for one product, remembered in localStorage for now.
  Phase 5 replaces this with the server wishlist; components keep the same call:
    const [saved, toggleSaved] = useWishlist(product.id)
*/
export default function useWishlist(productId) {
  const storageKey = `meridiem:wishlist:${productId}`;

  const [saved, setSaved] = useState(() => {
    try {
      return localStorage.getItem(storageKey) === '1';
    } catch {
      return false;
    }
  });

  function toggleSaved() {
    const next = !saved;
    setSaved(next);
    try {
      if (next) localStorage.setItem(storageKey, '1');
      else localStorage.removeItem(storageKey);
    } catch {
      // Storage can be blocked (private mode); the heart still toggles for this visit.
    }
  }

  return [saved, toggleSaved];
}
