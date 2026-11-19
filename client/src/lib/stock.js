// Stock comes from the variants the API sends with every product.
// Same signatures as the old simulation, so the callers did not change.

export function getStock(product, colorName, size) {
  return (
    product.variants.find((v) => v.color === colorName && v.size === size)
      ?.stock ?? 0
  );
}

/** True if at least one size of this color is in stock. */
export function isColorInStock(product, colorName) {
  return product.variants.some((v) => v.color === colorName && v.stock > 0);
}
