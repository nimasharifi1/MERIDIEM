import { Link } from 'react-router-dom';

import ImageFrame from '@/components/ui/ImageFrame';
import QuantityStepper from '@/components/ui/QuantityStepper';
import { useCart } from '@/context/cart';
import { MAX_PER_ORDER } from '@/lib/useProductSelection';
import useAction from '@/lib/useAction';
import { formatPrice } from '@/lib/format';

const textButton = 'type-label link-draw inline-flex h-11 items-center';

/*
  One line of the bag, used in the drawer and on the bag page.
  `large` gives the photo more room on the page. `onNavigate` closes the drawer
  when a link is followed (the drawer would otherwise stay open on the same page).
*/
export default function CartLine({ line, large = false, onNavigate }) {
  const { setQuantity, remove } = useCart();
  const action = useAction();

  const unavailable = line.issue === 'unavailable';
  const max = Math.min(line.available, MAX_PER_ORDER);
  const href = `/product/${line.slug}`;

  return (
    <li className="border-b border-stone py-6 first:pt-0">
      <div className="flex gap-4">
        <Link
          to={href}
          tabIndex={-1}
          aria-hidden="true"
          onClick={onNavigate}
          className={large ? 'w-28 shrink-0 md:w-32' : 'w-20 shrink-0'}
        >
          <ImageFrame src={line.image} alt="" ratio="aspect-[4/5]" label="" />
        </Link>

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex justify-between gap-4">
            <div className="min-w-0">
              <Link
                to={href}
                onClick={onNavigate}
                className="link-draw text-body"
              >
                {line.name}
              </Link>
              <p className="mt-1 flex items-center gap-2 text-small text-umber">
                <span
                  aria-hidden="true"
                  className="size-3 shrink-0 border border-stone"
                  style={{ backgroundColor: line.colorHex }}
                />
                {line.color} · {line.size}
              </p>
            </div>
            <div className="text-right tabular-nums">
              <p className="text-body">{formatPrice(line.lineTotalCents)}</p>
              {line.quantity > 1 && (
                <p className="text-small text-umber">
                  {formatPrice(line.unitPriceCents)} each
                </p>
              )}
            </div>
          </div>

          {line.issue && (
            <p role="alert" className="mt-3 text-small text-error">
              {unavailable
                ? 'This item is no longer available. Remove it to continue.'
                : `Only ${line.available} left in this size. Reduce the quantity to continue.`}
            </p>
          )}

          <div className="mt-4 flex items-center justify-between gap-4">
            {unavailable ? (
              <span />
            ) : (
              <QuantityStepper
                label={`Quantity of ${line.name}`}
                value={line.quantity}
                max={max}
                // Clamped, so a line with low stock steps down to what is really available.
                onChange={(quantity) =>
                  action.run(() =>
                    setQuantity(line.variantId, Math.min(quantity, max)),
                  )
                }
              />
            )}
            <button
              type="button"
              className={textButton}
              onClick={() => action.run(() => remove(line.variantId))}
            >
              Remove
            </button>
          </div>

          {action.error && (
            <p role="alert" className="mt-2 text-small text-error">
              {action.error.message}
            </p>
          )}
        </div>
      </div>
    </li>
  );
}
