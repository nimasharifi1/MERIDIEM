import { useState } from 'react';
import { getStock, isColorInStock } from '@/lib/stock';

export const MAX_PER_ORDER = 10;

/*
  The selection rules for one product, shared by the product page and quick view:
   - color defaults to the first color that has stock
   - size starts unselected
   - a chosen size only counts while it is in stock in the chosen color
     (derived below, so no effect is needed to clear it)
   - quantity is capped at the stock of the chosen size (and at 10)

  Create it inside a component that is keyed by product, so a new product
  starts with a fresh selection.
*/
export default function useProductSelection(product) {
  const [colorName, setColorName] = useState(() => {
    const found = product.colors.find((color) =>
      isColorInStock(product, color.name),
    );
    return (found ?? product.colors[0]).name;
  });
  const [sizeChoice, setSizeChoice] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [triedWithoutSize, setTriedWithoutSize] = useState(false);
  const [notice, setNotice] = useState('');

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
    setNotice('');
  }

  function chooseSize(value) {
    setSizeChoice(value);
    setNotice('');
  }

  function chooseQuantity(value) {
    setQuantity(value);
    setNotice('');
  }

  function addToBag() {
    if (!size) {
      setTriedWithoutSize(true);
      setNotice('');
      return;
    }
    // The bag does not exist yet (Phase 5). We only confirm the selection,
    // and say so on screen, so nothing pretends to work.
    setNotice(
      `${product.name} · ${colorName} · size ${size} · quantity ${qty} is ready to add. The bag itself is connected in Phase 5.`,
    );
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
    notice,
    chooseColor,
    chooseSize,
    chooseQuantity,
    addToBag,
  };
}
