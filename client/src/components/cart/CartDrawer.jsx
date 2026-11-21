import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';

import Button from '@/components/ui/Button';
import IconButton from '@/components/ui/IconButton';
import CartLine from '@/components/cart/CartLine';
import CheckoutButton from '@/components/cart/CheckoutButton';
import { useCart } from '@/context/cart';
import useDialog from '@/lib/useDialog';
import { formatPrice } from '@/lib/format';

/*
  The bag, sliding in from the right (full width on phones).
  Always in the DOM so it can animate; `invisible` keeps it out of the tab order
  while closed. Focus handling comes from useDialog, like the other panels.
*/
export default function CartDrawer({ open, onClose, returnFocusRef }) {
  const { cart, itemCount } = useCart();
  const panelRef = useRef(null);
  const closeRef = useRef(null);

  useDialog({
    open,
    onClose,
    panelRef,
    initialFocusRef: closeRef,
    returnFocusRef,
  });

  const hasItems = cart && cart.items.length > 0;

  return (
    <div
      className={[
        'fixed inset-0 z-50',
        'transition-[visibility] duration-(--duration-panel)',
        open ? 'visible' : 'invisible',
      ].join(' ')}
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className={[
          'absolute inset-0 bg-ink/40',
          'transition-opacity duration-(--duration-panel) ease-meridiem',
          open ? 'opacity-100' : 'opacity-0',
        ].join(' ')}
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Bag"
        className={[
          'absolute inset-y-0 right-0 flex w-full max-w-110 flex-col bg-ivory',
          'transition-[translate] duration-(--duration-panel) ease-meridiem',
          open ? 'translate-x-0' : 'translate-x-full',
        ].join(' ')}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-stone px-5">
          <h2 className="font-display text-h3">
            Bag
            {itemCount > 0 && (
              <span className="ml-2 text-umber">({itemCount})</span>
            )}
          </h2>
          <IconButton
            ref={closeRef}
            label="Close bag"
            className="-mr-3"
            onClick={onClose}
          >
            <X size={22} strokeWidth={1.5} />
          </IconButton>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-6">
          {!cart && (
            <p role="status" className="text-small text-umber">
              Loading
            </p>
          )}

          {cart && !hasItems && (
            <div>
              <p className="text-body text-umber">Your bag is empty.</p>
              <Button
                as={Link}
                to="/shop"
                variant="secondary"
                className="mt-6"
                onClick={onClose}
              >
                Continue shopping
              </Button>
            </div>
          )}

          {hasItems && (
            <ul>
              {cart.items.map((line) => (
                <CartLine
                  key={line.variantId}
                  line={line}
                  onNavigate={onClose}
                />
              ))}
            </ul>
          )}
        </div>

        {hasItems && (
          <div className="shrink-0 border-t border-stone px-5 py-6">
            <p className="flex items-baseline justify-between">
              <span className="type-label">Subtotal</span>
              <span className="type-price tabular-nums">
                {formatPrice(cart.subtotalCents)}
              </span>
            </p>
            <p className="mt-2 text-small text-umber">
              Shipping and discount codes are handled in your bag.
            </p>
            <div className="mt-6 grid gap-3">
              <Button
                as={Link}
                to="/cart"
                variant="secondary"
                fullWidth
                onClick={onClose}
              >
                View bag
              </Button>
              <CheckoutButton />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
