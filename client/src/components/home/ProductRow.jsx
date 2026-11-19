import { Link } from 'react-router-dom';
import ProductCard from '@/components/shop/ProductCard';
import TextLink from '@/components/ui/TextLink';

/** A titled row of four products with a link to see more. */
export default function ProductRow({
  id,
  eyebrow,
  title,
  to,
  linkLabel,
  products,
}) {
  return (
    <section
      aria-labelledby={id}
      className="container-page py-16 md:py-24 lg:py-32"
    >
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="type-label text-umber">{eyebrow}</p>
          <h2 id={id} className="mt-4 font-display text-h2">
            {title}
          </h2>
        </div>
        <TextLink as={Link} to={to}>
          {linkLabel}
        </TextLink>
      </div>

      <div className="mt-12 grid grid-cols-2 gap-x-4 gap-y-12 lg:grid-cols-4 lg:gap-x-6">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
}
