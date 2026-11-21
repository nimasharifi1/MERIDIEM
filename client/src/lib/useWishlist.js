import { useState } from 'react';

import { useCart } from '@/context/cart';
import useAction from '@/lib/useAction';
import { getStock, isColorInStock } from '@/lib/stock';

export const MAX_PER_ORDER = 10;

/*
  The selection rules for one product, shared by the product page and quick view:
   - color defaults to the first color that has stock
   - size starts unselected
   - a chosen size only counts while it is in stock in the chosen color
     (derived below, so no effect is needed to clear it)
   - quantity is capped at the stock of the chosen size (and at 10)

  addToBag() sends the chosen variant to the server's cart. On success it calls
  `onAdded` (quick view uses it to close itself) and opens the bag drawer; on
  failure `error` holds the server's message ("Only 2 left in this size.").

  Create it inside a component that is keyed by product, so a new product
  starts with a fresh selection.
*/
export default function useProductSelection(product, { onAdded } = {}) {
  const cart = useCart();
  const adding = useAction();

  const [colorName, setColorName] = useState(() => {
    const found = product.colors.find((color) =>
      isColorInStock(product, color.name),
    );
    return (found ?? product.colors[0]).name;
  });
  const [sizeChoice, setSizeChoice] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [triedWithoutSize, setTriedWithoutSize] = useState(false);
  const [error, setError] = useState('');

  const colorOptions = product.colors.map((color) => ({
    value: color.name,
    name: color.name,
    hex: color.hex,
    available: isColorInStock(product, color.name),
  }));

  const sizeOptions = product.sizes.map((value) => ({
    value,
    available: getStock(product, colorName, value) > 0,
  }));

  const size =
    sizeChoice && getStock(product, colorName, sizeChoice) > 0
      ? sizeChoice
      : null;
  const stock = size ? getStock(product, colorName, size) : null;
  const maxQuantity = stock ? Math.min(stock, MAX_PER_ORDER) : MAX_PER_ORDER;
  const qty = Math.min(quantity, maxQuantity);

  function chooseColor(name) {
    setColorName(name);
    setError('');
  }

  function chooseSize(value) {
    setSizeChoice(value);
    setError('');
  }

  function chooseQuantity(value) {
    setQuantity(value);
    setError('');
  }

  function addToBag() {
    if (!size) {
      setTriedWithoutSize(true);
      setError('');
      return;
    }

    const variant = product.variants.find(
      (v) => v.color === colorName && v.size === size,
    );
    adding.run(async () => {
      try {
        await cart.add(variant.id, qty);
        setError('');
        onAdded?.();
        cart.openDrawer();
      } catch (caught) {
        setError(caught.message);
      }
    });
  }

  return {
    colorName,
    size,
    stock,
    qty,
    maxQuantity,
    colorOptions,
    sizeOptions,
    triedWithoutSize,
    error,
    adding: adding.pending,
    chooseColor,
    chooseSize,
    chooseQuantity,
    addToBag,
  };
}
