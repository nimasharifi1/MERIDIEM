import { Section } from '@/components/admin/fields';
import TaxonomyForm from '@/components/admin/TaxonomyForm';
import { ErrorNotice, PageSkeleton } from '@/components/ui/Status';
import useApi from '@/lib/useApi';
import useDocumentTitle from '@/lib/useDocumentTitle';

const GROUPS = [
  {
    kind: 'categories',
    title: 'Categories',
    singular: 'category',
    hint: 'Shown in the shop menu and filters. A category belongs to one department.',
    fields: [
      { name: 'name', label: 'Name' },
      {
        name: 'slug',
        label: 'Slug',
        hint: 'Part of the address. Leave empty when adding to make it from the name.',
      },
      {
        name: 'department',
        label: 'Department',
        type: 'select',
        options: [
          ['women', 'Women'],
          ['men', 'Men'],
        ],
      },
      {
        name: 'sortOrder',
        label: 'Order',
        type: 'number',
        hint: 'Lower numbers come first.',
      },
    ],
    meta: (item) => `${item.department} · ${item.productCount} products`,
  },
  {
    kind: 'collections',
    title: 'Collections',
    singular: 'collection',
    hint: 'Editorial groupings such as Dawn, Meridiem and Dusk. Deleting one only unlinks its products.',
    fields: [
      { name: 'name', label: 'Name' },
      {
        name: 'slug',
        label: 'Slug',
        hint: 'Leave empty when adding to make it from the name.',
      },
      { name: 'tagline', label: 'Tagline' },
      {
        name: 'imageUrl',
        label: 'Image address',
        hint: 'For example /images/collections/dawn.jpg',
      },
      { name: 'description', label: 'Description', type: 'textarea' },
      { name: 'sortOrder', label: 'Order', type: 'number' },
    ],
    meta: (item) => `${item.productCount} products`,
  },
  {
    kind: 'colors',
    title: 'Colors',
    singular: 'color',
    hint: 'The colors a variant can have. A color that variants use cannot be deleted.',
    fields: [
      { name: 'name', label: 'Name' },
      { name: 'hex', label: 'Hex value', hint: 'Like #1A1816' },
    ],
    meta: (item) => `${item.variantCount} variants`,
    swatch: (item) => item.hex,
  },
];

function Group({ spec, items, onChanged }) {
  return (
    <Section title={spec.title} hint={spec.hint}>
      <ul className="border-t border-stone">
        {items.map((item) => (
          <li key={item.id}>
            <details className="border-b border-stone">
              <summary className="flex cursor-pointer items-center justify-between gap-4 py-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink">
                <span className="flex min-w-0 items-center gap-3">
                  {spec.swatch && (
                    <span
                      aria-hidden="true"
                      className="size-4 shrink-0 border border-stone"
                      style={{ background: spec.swatch(item) }}
                    />
                  )}
                  <span className="truncate text-body">{item.name}</span>
                </span>
                <span className="shrink-0 text-small text-umber">
                  {spec.meta(item)}
                </span>
              </summary>
              <div className="pb-6">
                <TaxonomyForm
                  kind={spec.kind}
                  fields={spec.fields}
                  item={item}
                  onChanged={onChanged}
                />
              </div>
            </details>
          </li>
        ))}
      </ul>

      <details className="mt-6">
        <summary className="type-label cursor-pointer text-umber">
          Add a {spec.singular}
        </summary>
        <div className="mt-6">
          <TaxonomyForm
            kind={spec.kind}
            fields={spec.fields}
            onChanged={onChanged}
          />
        </div>
      </details>
    </Section>
  );
}

export default function Catalog() {
  const { data, error, retry } = useApi('/api/admin/taxonomy');
  useDocumentTitle('Catalog · Admin');

  if (error) {
    return (
      <main className="px-4 py-12 md:px-8">
        <ErrorNotice error={error} onRetry={retry} />
      </main>
    );
  }
  if (!data) return <PageSkeleton />;

  return (
    <main className="max-w-230 px-4 pb-24 pt-8 md:px-8 md:pt-12">
      <h1 className="font-display text-h2">Catalog</h1>
      <p className="mt-2 max-w-[62ch] text-small text-umber">
        The lists that products are organized by. Open an entry to edit or
        delete it.
      </p>
      {GROUPS.map((spec) => (
        <Group
          key={spec.kind}
          spec={spec}
          items={data[spec.kind]}
          onChanged={retry}
        />
      ))}
    </main>
  );
}
