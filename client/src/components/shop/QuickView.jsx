import { Link } from 'react-router-dom';

import Modal from '@/components/ui/Modal';
import Button from '@/components/ui/Button';
import TextLink from '@/components/ui/TextLink';
import ImageFrame from '@/components/ui/ImageFrame';
import SizeSelector from '@/components/ui/SizeSelector';
import ColorSwatches from '@/components/ui/ColorSwatches';
import QuantityStepper from '@/components/ui/QuantityStepper';
import StockLine from '@/components/shop/StockLine';
import useProductSelection from '@/lib/useProductSelection';
import { formatPrice } from '@/lib/format';

export default function QuickView({ open, onClose, product, returnFocusRef }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Quick view"
      size="wide"
      returnFocusRef={returnFocusRef}
    >
      {/* key: a different product starts with a fresh selection. */}
      {product && (
        <QuickViewBody
          key={product.slug}
          product={product}
          onNavigate={onClose}
        />
      )}
    </Modal>
  );
}

function QuickViewBody({ product, onNavigate }) {
  const selection = useProductSelection(product);
  const departmentLabel = product.department === 'women' ? 'Women' : 'Men';

  return (
    <div className="grid grid-cols-1 gap-8 md:grid-cols-2 md:gap-10">
      <ImageFrame
        src={product.images[0]}
        alt={product.name}
        label="Full length"
        ratio="aspect-[4/3] md:aspect-[4/5]"
      />

      <div className="min-w-0">
        <p className="type-label text-umber">
          {departmentLabel} · {product.category}
        </p>
        <h3 className="mt-3 font-display text-h2 font-light">{product.name}</h3>

        <p className="mt-3 flex items-baseline gap-3 text-body tabular-nums">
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

        <p className="mt-4 text-small text-umber">{product.description}</p>

        <div className="mt-6 flex flex-col gap-6">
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

        {selection.notice && (
          <p
            role="status"
            className="mt-4 border border-stone p-4 text-small text-umber"
          >
            <span className="type-label block text-ink">Development note</span>
            <span className="mt-2 block">{selection.notice}</span>
          </p>
        )}

        <div className="mt-6">
          <TextLink
            as={Link}
            to={`/product/${product.slug}`}
            onClick={onNavigate}
          >
            View full details
          </TextLink>
        </div>
      </div>
    </div>
  );
}
