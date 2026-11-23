import CollectionPanels from '@/components/home/CollectionPanels';
import { ErrorNotice, ProductGridSkeleton } from '@/components/ui/Status';
import useApi from '@/lib/useApi';
import useDocumentTitle from '@/lib/useDocumentTitle';

export default function Collections() {
  const { data, error, retry } = useApi('/api/collections');
  useDocumentTitle('Collections');

  return (
    <main className="container-page pb-24 pt-12 md:pt-16">
      <header>
        <p className="type-label text-umber">Collections</p>
        <h1 className="mt-4 font-display text-h1 font-light">
          Dawn, Meridiem, Dusk
        </h1>
        <p className="mt-4 max-w-[52ch] text-body text-umber">
          Three collections, named for the hours of the day and designed around
          the light in each.
        </p>
      </header>

      <div className="mt-12">
        {error ? (
          <ErrorNotice error={error} onRetry={retry} />
        ) : data ? (
          <CollectionPanels collections={data} />
        ) : (
          <ProductGridSkeleton
            count={3}
            className="grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-6"
          />
        )}
      </div>
    </main>
  );
}
