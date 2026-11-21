import { Link } from 'react-router-dom';

import Button from '@/components/ui/Button';
import { ErrorNotice } from '@/components/ui/Status';
import CartLine from '@/components/cart/CartLine';
import CartSummary from '@/components/cart/CartSummary';
import CheckoutButton from '@/components/cart/CheckoutButton';
import DiscountForm from '@/components/cart/DiscountForm';
import { useCart } from '@/context/cart';
import useDocumentTitle from '@/lib/useDocumentTitle';

export default function Cart() {
  const { cart, error, reload } = useCart();
  useDocumentTitle('Bag');

  let content;
  if (!cart && error) {
    content = <ErrorNotice error={error} onRetry={reload} />;
  } else if (!cart) {
    content = (
      <p role="status" className="mt-12 text-small text-umber">
        Loading
      </p>
    );
  } else if (cart.items.length === 0) {
    content = (
      <div className="mt-12">
        <p className="text-body text-umber">Your bag is empty.</p>
        <Button as={Link} to="/shop" className="mt-6">
          Continue shopping
        </Button>
      </div>
    );
  } else {
    content = (
      <div className="mt-12 grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
        <ul className="min-w-0 border-t border-stone pt-6 lg:col-span-7">
          {cart.items.map((line) => (
            <CartLine key={line.variantId} line={line} large />
          ))}
        </ul>

        <aside
          aria-label="Order summary"
          className="min-w-0 self-start lg:sticky lg:top-24 lg:col-span-5"
        >
          <h2 className="font-display text-h3">Summary</h2>
          <div className="mt-6 flex flex-col gap-8">
            <DiscountForm />
            <CartSummary cart={cart} />
            {!cart.canCheckout && (
              <p role="status" className="text-small text-error">
                Some items need your attention before you can check out.
              </p>
            )}
            <CheckoutButton />
          </div>
        </aside>
      </div>
    );
  }

  return (
    <main className="container-page pb-24 pt-12 md:pt-16">
      <p className="type-label text-umber">Bag</p>
      <h1 className="mt-4 font-display text-h1 font-light">Your bag</h1>
      {content}
    </main>
  );
}
