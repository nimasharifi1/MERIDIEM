import { Link, useParams } from 'react-router-dom';

import ProductCard from '@/components/shop/ProductCard';
import TextLink from '@/components/ui/TextLink';
import NotFound from '@/pages/NotFound';
import useDocumentTitle from '@/lib/useDocumentTitle';
import { getCollection, getCollections } from '@/lib/collections';

export default function Collection() {
  const { slug } = useParams();
  const collection = getCollection(slug);

  useDocumentTitle(collection?.name);

  if (!collection) return <NotFound />;

  const others = getCollections().filter(
    (item) => item.slug !== collection.slug,
  );

  return (
    <main className="container-page pb-24 pt-12 md:pt-16">
      <header>
        <p className="type-label text-umber">Collection</p>
        <h1 className="mt-4 font-display text-h1 font-light">
          {collection.name}
        </h1>
        <p className="mt-4 font-display text-h3 text-umber">
          {collection.tagline}
        </p>
        <p className="mt-4 max-w-[56ch] text-body text-umber">
          {collection.description}
        </p>
      </header>

      <div className="mt-12 grid grid-cols-2 gap-x-4 gap-y-12 border-t border-stone pt-12 md:grid-cols-3 md:gap-x-6 xl:grid-cols-4">
        {collection.products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>

      <nav
        aria-label="Other collections"
        className="mt-24 flex flex-wrap items-center gap-x-8 gap-y-4 border-t border-stone pt-8"
      >
        <span className="type-label text-umber">Also</span>
        {others.map((item) => (
          <TextLink key={item.slug} as={Link} to={`/collections/${item.slug}`}>
            {item.name}
          </TextLink>
        ))}
      </nav>
    </main>
  );
}
