import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Heart } from 'lucide-react';

import Button from '@/components/ui/Button';
import SizeSelector from '@/components/ui/SizeSelector';
import ColorSwatches from '@/components/ui/ColorSwatches';
import QuantityStepper from '@/components/ui/QuantityStepper';
import Accordion from '@/components/ui/Accordion';
import { ErrorNotice, PageSkeleton } from '@/components/ui/Status';
import ProductGallery from '@/components/shop/ProductGallery';
import ProductCard from '@/components/shop/ProductCard';
import SizeGuide from '@/components/shop/SizeGuide';
import StockLine from '@/components/shop/StockLine';
import NotFound from '@/pages/NotFound';
import useApi from '@/lib/useApi';
import useWishlist from '@/lib/useWishlist';
import useDocumentTitle from '@/lib/useDocumentTitle';
import useProductSelection from '@/lib/useProductSelection';
import { formatPrice } from '@/lib/format';
import { FREE_SHIPPING_THRESHOLD_CENTS } from '@/config';

export default function Product() {
  const { slug } = useParams();
  const {
    data: product,
    error,
    loading,
    retry,
  } = useApi(`/api/products/${encodeURIComponent(slug)}`);

  if (error?.status === 404) return <NotFound />;
  if (error) {
    return (
      <main className="container-page section-y">
        <ErrorNotice error={error} onRetry={retry} />
      </main>
    );
  }
  if (loading || !product) return <PageSkeleton />;

  // key: moving to another product (for example from "You may also like")
  // starts with a fresh selection.
  return <ProductView key={product.slug} product={product} />;
}

function ProductView({ product }) {
  const selection = useProductSelection(product);
  const [guideOpen, setGuideOpen] = useState(false);
  const [saved, toggleSaved] = useWishlist(product.id);
  const guideButtonRef = useRef(null);

  useDocumentTitle(product.name);

  const departmentLabel = product.department === 'women' ? 'Women' : 'Men';

  const details = [
    { title: 'Materials', content: <p>{product.material}</p> },
    { title: 'Care', content: <p>{product.care}</p> },
    {
      title: 'Shipping and returns',
      content: (
        <p>
          Complimentary standard shipping on orders over{' '}
          {formatPrice(FREE_SHIPPING_THRESHOLD_CENTS)}. Unworn pieces with tags
          can be returned within 30 days.
        </p>
      ),
    },
  ];

  return (
    <main className="container-page pb-24 pt-8 md:pt-12">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb">
        <ol className="flex flex-wrap items-center gap-2 text-small text-umber">
          <li>
            <Link to="/" className="link-draw">
              Home
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link to={`/shop/${product.department}`} className="link-draw">
              {departmentLabel}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link
              to={`/shop/${product.department}?category=${encodeURIComponent(product.category)}`}
              className="link-draw"
            >
              {product.category}
            </Link>
          </li>
        </ol>
      </nav>

      <div className="mt-6 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-16">
        <div className="min-w-0 lg:col-span-7">
          <ProductGallery product={product} />
        </div>

        <div className="min-w-0 lg:col-span-5">
          <p className="type-label text-umber">
            {departmentLabel} · {product.category}
            {product.isNew && ' · New'}
          </p>
          <h1 className="mt-4 font-display text-h2 font-light">
            {product.name}
          </h1>

          <p className="mt-4 flex items-baseline gap-3 text-body tabular-nums">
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

          <p className="mt-6 max-w-[62ch] text-body text-umber">
            {product.description}
          </p>

          <div className="mt-8 flex flex-col gap-8">
            <ColorSwatches
              colors={selection.colorOptions}
              value={selection.colorName}
              onChange={selection.chooseColor}
            />

            <div>
              <SizeSelector
                sizes={selection.sizeOptions}
                value={selection.size}
                onChange={selection.chooseSize}
              />
              <button
                ref={guideButtonRef}
                type="button"
                onClick={() => setGuideOpen(true)}
                className="type-label link-draw mt-4"
              >
                Size guide
              </button>

              {selection.triedWithoutSize && !selection.size && (
                <p role="alert" className="mt-3 text-small text-error">
                  Select a size to continue.
                </p>
              )}
            </div>

            <StockLine
              size={selection.size}
              stock={selection.stock}
              colorName={selection.colorName}
            />
          </div>

          <div className="mt-2 flex gap-3">
            <QuantityStepper
              value={selection.qty}
              onChange={selection.chooseQuantity}
              max={selection.maxQuantity}
            />
            <Button className="flex-1" onClick={selection.addToBag}>
              Add to bag
            </Button>
          </div>

          <Button
            variant="secondary"
            fullWidth
            className="mt-3"
            aria-pressed={saved}
            onClick={toggleSaved}
          >
            <Heart
              size={16}
              strokeWidth={1.5}
              aria-hidden="true"
              fill={saved ? 'currentColor' : 'none'}
            />
            {saved ? 'Saved to wishlist' : 'Save to wishlist'}
          </Button>

          {selection.notice && (
            <p
              role="status"
              className="mt-4 border border-stone p-4 text-small text-umber"
            >
              <span className="type-label block text-ink">
                Development note
              </span>
              <span className="mt-2 block">{selection.notice}</span>
            </p>
          )}

          <div className="mt-10">
            <Accordion items={details} />
          </div>
        </div>
      </div>

      {/* Related products (sent with the product by the API) */}
      <section
        aria-labelledby="related-heading"
        className="mt-24 border-t border-stone pt-16"
      >
        <h2 id="related-heading" className="font-display text-h2">
          You may also like
        </h2>
        <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-12 md:grid-cols-4 md:gap-x-6">
          {product.related.map((item) => (
            <ProductCard key={item.id} product={item} />
          ))}
        </div>
      </section>

      <SizeGuide
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        department={product.department}
        returnFocusRef={guideButtonRef}
      />
    </main>
  );
}
