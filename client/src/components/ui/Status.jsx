import Button from '@/components/ui/Button';

/* Loading and error states shared by every page that fetches data. */

// Bone blocks in the shape of product cards, with a quiet pulse
// (the global reduced-motion rule stops it for people who ask for less motion).
export function ProductGridSkeleton({
  count = 8,
  className = 'grid grid-cols-2 gap-x-4 gap-y-12 md:grid-cols-3 md:gap-x-6 xl:grid-cols-4',
}) {
  return (
    <div role="status" className={`animate-pulse ${className}`}>
      <span className="sr-only">Loading</span>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} aria-hidden="true">
          <div className="aspect-4/5 bg-bone" />
          <div className="mt-4 h-4 w-2/3 bg-bone" />
          <div className="mt-2 h-4 w-1/3 bg-bone" />
        </div>
      ))}
    </div>
  );
}

// A whole page while its data loads.
export function PageSkeleton() {
  return (
    <main className="container-page pb-24 pt-12 md:pt-16">
      <div aria-hidden="true" className="animate-pulse">
        <div className="h-4 w-24 bg-bone" />
        <div className="mt-6 h-10 w-2/3 max-w-120 bg-bone" />
      </div>
      <div className="mt-12">
        <ProductGridSkeleton
          count={4}
          className="grid grid-cols-2 gap-x-4 gap-y-12 lg:grid-cols-4 lg:gap-x-6"
        />
      </div>
    </main>
  );
}

export function ErrorNotice({ error, onRetry }) {
  return (
    <div role="alert" className="py-8">
      <h2 className="font-display text-h3">We could not load this.</h2>
      <p className="mt-3 max-w-[62ch] text-body text-umber">{error.message}</p>
      {onRetry && (
        <Button variant="secondary" className="mt-6" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

// A homepage section that is waiting for data, or failed to get it.
export function SectionStatus({ error, retry }) {
  return (
    <section className="container-page py-16 md:py-24 lg:py-32">
      {error ? (
        <ErrorNotice error={error} onRetry={retry} />
      ) : (
        <ProductGridSkeleton
          count={4}
          className="grid grid-cols-2 gap-x-4 lg:grid-cols-4 lg:gap-x-6"
        />
      )}
    </section>
  );
}
