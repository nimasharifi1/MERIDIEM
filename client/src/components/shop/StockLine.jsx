/** The availability line under the size selector. Shared by the product page and quick view. */
export default function StockLine({ size, stock, colorName }) {
  return (
    <p role="status" className="min-h-6 text-small">
      {size === null && (
        <span className="text-umber">Select a size to see availability.</span>
      )}
      {size !== null && stock <= 3 && (
        <span>
          Only {stock} left in {colorName}, size {size}.
        </span>
      )}
      {size !== null && stock > 3 && (
        <span className="text-success">In stock</span>
      )}
    </p>
  );
}
