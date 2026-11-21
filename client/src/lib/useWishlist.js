import { useWishlistContext } from '@/context/wishlist';

/*
  Wishlist state for one product. The call is the same as in Phase 2, so the
  components that use it did not change:
    const [saved, toggleSaved] = useWishlist(product.id)
  The data now comes from the server (see components/shop/WishlistProvider.jsx).
*/
export default function useWishlist(productId) {
  const { ids, toggle } = useWishlistContext();
  return [ids.has(productId), () => toggle(productId)];
}
