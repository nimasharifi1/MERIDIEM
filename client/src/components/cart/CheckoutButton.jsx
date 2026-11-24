import { Link } from 'react-router-dom';

import Button from '@/components/ui/Button';
import { useCart } from '@/context/cart';

// A real link to checkout, disabled while the bag is empty or a line has a stock problem.
// (The drawer closes by itself when the page changes.)
export default function CheckoutButton() {
  const { cart } = useCart();

  if (!cart?.canCheckout) {
    return (
      <Button fullWidth disabled>
        Checkout
      </Button>
    );
  }

  return (
    <Button as={Link} to="/checkout" fullWidth>
      Checkout
    </Button>
  );
}
