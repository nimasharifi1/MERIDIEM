import useDocumentTitle from '@/lib/useDocumentTitle';

/* The shared frame for text pages: eyebrow, title, intro, then a comfortable reading column. */
export default function ContentPage({
  eyebrow,
  title,
  intro,
  updated,
  sample,
  children,
}) {
  useDocumentTitle(title);

  return (
    <main className="container-page pb-24 pt-12 md:pt-16">
      <p className="type-label text-umber">{eyebrow}</p>
      <h1 className="mt-4 font-display text-h1 font-light">{title}</h1>
      {intro && (
        <p className="mt-6 max-w-[62ch] text-body text-umber">{intro}</p>
      )}
      {updated && (
        <p className="mt-3 text-small text-umber">Last updated {updated}</p>
      )}
      {sample && (
        <p className="mt-3 text-small text-umber">
          Sample page: it shows how this would read for a real store. Nothing
          here is a promise.
        </p>
      )}
      <div className="mt-12 max-w-[68ch]">{children}</div>
    </main>
  );
}

// A titled section of text. Pass paragraphs (or a list) as children.
export function Block({ title, children }) {
  return (
    <section className="mt-12 first:mt-0">
      <h2 className="font-display text-h3">{title}</h2>
      <div className="mt-4 flex flex-col gap-4 text-body text-umber">
        {children}
      </div>
    </section>
  );
}

export const List = ({ children }) => (
  <ul className="list-disc space-y-2 pl-5">{children}</ul>
);
