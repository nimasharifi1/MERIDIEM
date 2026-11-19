// TEMPORARY: simulated stock so the product page can show every state.
// In Phase 3 this function is replaced by real data from product_variants.stock,
// and callers keep using the same signature.
//
// The result is deterministic (same inputs, same answer), so a product does not
// change stock between renders or page loads.

export function getStock(product, colorName, size) {
  const colorIndex = product.colors.findIndex(
    (color) => color.name === colorName,
  );
  const sizeIndex = product.sizes.indexOf(size);
  if (colorIndex === -1 || sizeIndex === -1) return 0;

  const n = (product.id * 31 + colorIndex * 17 + sizeIndex * 7) % 10;
  if (n === 0) return 0; // sold out
  if (n <= 2) return n + 1; // low stock: 2 or 3 left
  return 12;
}

/** True if at least one size of this color is in stock. */
export function isColorInStock(product, colorName) {
  return product.sizes.some((size) => getStock(product, colorName, size) > 0);
}
