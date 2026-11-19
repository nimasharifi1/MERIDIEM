import { Link, useParams } from 'react-router-dom';

import ProductCard from '@/components/shop/ProductCard';
import TextLink from '@/components/ui/TextLink';
import { ErrorNotice, PageSkeleton } from '@/components/ui/Status';
import NotFound from '@/pages/NotFound';
import useApi from '@/lib/useApi';
import useDocumentTitle from '@/lib/useDocumentTitle';

export default function Collection() {
  const { slug } = useParams();
  const {
    data: collection,
    error,
    loading,
    retry,
  } = useApi(`/api/collections/${encodeURIComponent(slug)}`);
  const all = useApi('/api/collections'); // only for the "Also" links at the bottom

  useDocumentTitle(loading ? null : collection?.name);

  if (error?.status === 404) return <NotFound />;
  if (error) {
    return (
      <main className="container-page section-y">
        <ErrorNotice error={error} onRetry={retry} />
      </main>
    );
  }
  if (loading || !collection) return <PageSkeleton />;

  const others = (all.data ?? []).filter(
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

      {others.length > 0 && (
        <nav
          aria-label="Other collections"
          className="mt-24 flex flex-wrap items-center gap-x-8 gap-y-4 border-t border-stone pt-8"
        >
          <span className="type-label text-umber">Also</span>
          {others.map((item) => (
            <TextLink
              key={item.slug}
              as={Link}
              to={`/collections/${item.slug}`}
            >
              {item.name}
            </TextLink>
          ))}
        </nav>
      )}
    </main>
  );
}
