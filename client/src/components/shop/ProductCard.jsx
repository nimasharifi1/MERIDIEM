import { Link } from 'react-router-dom';
import { Eye, Heart } from 'lucide-react';

import ImageFrame from '@/components/ui/ImageFrame';
import IconButton from '@/components/ui/IconButton';
import useWishlist from '@/lib/useWishlist';
import { useQuickView } from '@/context/quickView';
import { formatPrice } from '@/lib/format';

/*
  Minimal card: image, name, category, price, color dots.

  Structure: the image link and the text link go to the same place, so the
  image link is hidden from keyboard and screen readers (tabIndex -1,
  aria-hidden). The heart and quick view buttons are siblings of the links,
  never inside them, because a button nested in a link is invalid HTML.

  Quick view: on devices with a mouse the bar slides up on hover or keyboard
  focus. On touch screens there is no hover, so it is always visible.
*/
export default function ProductCard({ product }) {
  const [saved, toggleSaved] = useWishlist(product.id);
  const { openQuickView } = useQuickView();
  const [first, second] = product.images;

  return (
    <article className="group">
      <div className="relative overflow-hidden">
        <Link
          to={`/product/${product.slug}`}
          tabIndex={-1}
          aria-hidden="true"
          className="block"
        >
          <ImageFrame
            src={first}
            alt=""
            ratio="aspect-[4/5]"
            imgClassName="transition-transform duration-(--duration-panel) ease-meridiem group-hover:scale-[1.03]"
          >
            {second && (
              <img
                src={second}
                alt=""
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
                className="absolute inset-0 size-full object-cover opacity-0 transition-opacity duration-(--duration-panel) ease-meridiem group-hover:opacity-100"
              />
            )}
          </ImageFrame>
        </Link>

        <button
          type="button"
          onClick={(event) => openQuickView(product, event.currentTarget)}
          className={[
            'type-label absolute inset-x-0 bottom-0 flex h-11 items-center justify-center gap-2 bg-ivory/90 text-ink',
            'transition-[translate] duration-(--duration-hover) ease-meridiem',
            'focus-visible:-outline-offset-2',
            '[@media(hover:hover)]:translate-y-full',
            '[@media(hover:hover)]:group-hover:translate-y-0',
            '[@media(hover:hover)]:group-focus-within:translate-y-0',
          ].join(' ')}
        >
          <Eye size={16} strokeWidth={1.5} aria-hidden="true" />
          Quick view
          <span className="sr-only">: {product.name}</span>
        </button>

        <div className="absolute right-1 top-1 bg-ivory/80">
          <IconButton
            label={
              saved
                ? `Remove ${product.name} from wishlist`
                : `Add ${product.name} to wishlist`
            }
            aria-pressed={saved}
            onClick={toggleSaved}
          >
            <Heart
              size={18}
              strokeWidth={1.5}
              fill={saved ? 'currentColor' : 'none'}
            />
          </IconButton>
        </div>
      </div>

      <Link to={`/product/${product.slug}`} className="mt-4 block">
        <h3 className="font-display text-body">{product.name}</h3>
        <div className="mt-1 flex items-baseline justify-between gap-4">
          <p className="text-small text-umber">{product.category}</p>
          <p className="type-price flex items-baseline gap-2">
            {product.compareAtCents && (
              <s className="text-umber">
                <span className="sr-only">Original price </span>
                {formatPrice(product.compareAtCents)}
              </s>
            )}
            <span>
              {product.compareAtCents && <span className="sr-only">Now </span>}
              {formatPrice(product.priceCents)}
            </span>
          </p>
        </div>
      </Link>

      <ul aria-label="Available colors" className="mt-3 flex gap-2">
        {product.colors.map((color) => (
          <li key={color.name}>
            <span
              className="block size-3 rounded-full border border-stone"
              style={{ backgroundColor: color.hex }}
            />
            <span className="sr-only">{color.name}</span>
          </li>
        ))}
      </ul>
    </article>
  );
}
