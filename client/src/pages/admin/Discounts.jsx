import { Section } from '@/components/admin/fields';
import DiscountForm from '@/components/admin/DiscountForm';
import { ErrorNotice, PageSkeleton } from '@/components/ui/Status';
import { formatPrice } from '@/lib/format';
import useApi from '@/lib/useApi';
import useDocumentTitle from '@/lib/useDocumentTitle';

const STATUS = {
  active: 'Active',
  disabled: 'Disabled',
  scheduled: 'Not started',
  expired: 'Expired',
  used_up: 'Used up',
};

const describe = (d) =>
  d.type === 'percent' ? `${d.value}% off` : `${formatPrice(d.value)} off`;

export default function Discounts() {
  const { data, error, retry } = useApi('/api/admin/discounts');
  useDocumentTitle('Discounts · Admin');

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
      <h1 className="font-display text-h2">Discounts</h1>
      <p className="mt-2 max-w-[62ch] text-small text-umber">
        Codes customers enter in their bag. The same rules apply at checkout:
        active, within its dates, under its use limit and above its minimum
        spend.
      </p>

      <Section title="Codes">
        {data.items.length === 0 ? (
          <p className="text-body text-umber">No codes yet.</p>
        ) : (
          <ul className="border-t border-stone">
            {data.items.map((item) => (
              <li key={item.id}>
                <details className="border-b border-stone">
                  <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-x-4 gap-y-1 py-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink">
                    <span className="text-body">{item.code}</span>
                    <span className="text-small text-umber">
                      {describe(item)} · used {item.usedCount}
                      {item.maxUses ? ` of ${item.maxUses}` : ''} ·{' '}
                      {STATUS[item.status]}
                    </span>
                  </summary>
                  <div className="pb-6">
                    <DiscountForm item={item} onChanged={retry} />
                  </div>
                </details>
              </li>
            ))}
          </ul>
        )}

        <details className="mt-6">
          <summary className="type-label cursor-pointer text-umber">
            Add a code
          </summary>
          <div className="mt-6">
            <DiscountForm onChanged={retry} />
          </div>
        </details>
      </Section>
    </main>
  );
}
