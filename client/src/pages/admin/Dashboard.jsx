import { Link } from 'react-router-dom';
import { ErrorNotice, PageSkeleton } from '@/components/ui/Status';
import { formatPrice } from '@/lib/format';
import { statusLabel } from '@/lib/orders';
import useApi from '@/lib/useApi';
import useDocumentTitle from '@/lib/useDocumentTitle';

const dayFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});
const shortDay = (iso) => dayFormat.format(new Date(`${iso}T00:00:00Z`));

function Tile({ label, value, note }) {
  return (
    <div className="border border-stone p-5">
      <p className="type-label text-umber">{label}</p>
      <p className="mt-3 font-display text-h2 tabular-nums">{value}</p>
      {note && <p className="mt-1 text-small text-umber">{note}</p>}
    </div>
  );
}

function Panel({ title, children }) {
  return (
    <section aria-label={title} className="border border-stone p-5">
      <h2 className="font-display text-h3">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

const Empty = ({ children }) => (
  <p className="text-body text-umber">{children}</p>
);

// Fourteen bars scaled to the busiest day. Zero days keep a thin line so the axis stays readable.
function RevenueChart({ days }) {
  const max = Math.max(...days.map((d) => d.revenueCents), 1);
  const total = days.reduce((sum, d) => sum + d.revenueCents, 0);
  return (
    <figure>
      <div
        role="img"
        aria-label={`Paid revenue per day for the last 14 days, ${formatPrice(total)} in total.`}
        className="flex h-40 items-end gap-1"
      >
        {days.map((day) => (
          <div
            key={day.date}
            title={`${shortDay(day.date)}: ${formatPrice(day.revenueCents)} (${day.orders} orders)`}
            style={{
              height: `${Math.max((day.revenueCents / max) * 100, 1.5)}%`,
            }}
            className={`flex-1 ${day.revenueCents ? 'bg-clay' : 'bg-bone'}`}
          />
        ))}
      </div>
      <figcaption className="mt-2 flex justify-between text-small text-umber">
        <span>{shortDay(days[0].date)}</span>
        <span>{shortDay(days.at(-1).date)}</span>
      </figcaption>
    </figure>
  );
}

export default function Dashboard() {
  const { data, error, retry } = useApi('/api/admin/stats');
  useDocumentTitle('Dashboard · Admin');

  if (error) {
    return (
      <main className="container-page py-12">
        <ErrorNotice error={error} onRetry={retry} />
      </main>
    );
  }
  if (!data) return <PageSkeleton />;

  const {
    revenue,
    orders,
    customers,
    products,
    lowStock,
    recentOrders,
    topProducts,
    revenueByDay,
  } = data;
  const stockAlerts = products.outOfStockVariants + products.lowStockVariants;

  return (
    <main className="px-4 pb-24 pt-8 md:px-8 md:pt-12">
      <h1 className="font-display text-h2">Dashboard</h1>
      <p className="mt-2 max-w-[62ch] text-small text-umber">
        Paid orders only. Payments are a development simulation, so these
        figures are test data.
      </p>

      <div className="mt-8 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Tile
          label="Revenue, 7 days"
          value={formatPrice(revenue.last7DaysCents)}
          note={`${orders.last7Days} orders`}
        />
        <Tile
          label="Revenue, 30 days"
          value={formatPrice(revenue.last30DaysCents)}
          note={`${orders.last30Days} orders`}
        />
        <Tile
          label="Customers"
          value={customers.total}
          note={`${customers.last30Days} new in 30 days`}
        />
        <Tile
          label="Stock alerts"
          value={stockAlerts}
          note={`${products.outOfStockVariants} sold out, ${products.lowStockVariants} low`}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Panel title="Revenue, last 14 days">
            <RevenueChart days={revenueByDay} />
          </Panel>
        </div>
        <Panel title="Orders by status">
          <dl className="space-y-2">
            {Object.entries(orders.byStatus).map(([status, count]) => (
              <div key={status} className="flex justify-between text-body">
                <dt className="text-umber">{statusLabel(status)}</dt>
                <dd className="tabular-nums">{count}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel title="Recent orders">
          {recentOrders.length === 0 ? (
            <Empty>No orders yet.</Empty>
          ) : (
            <ul className="divide-y divide-stone">
              {recentOrders.map((order) => (
                <li
                  key={order.orderNumber}
                  className="flex items-center justify-between gap-4 py-3"
                >
                  <div className="min-w-0">
                    <Link
                      to={`/admin/orders/${order.orderNumber}`}
                      className="link-draw text-body"
                    >
                      {order.orderNumber}
                    </Link>
                    <p className="truncate text-small text-umber">
                      {order.email}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="type-price tabular-nums">
                      {formatPrice(order.totalCents)}
                    </p>
                    <p className="text-small text-umber">
                      {statusLabel(order.status)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Low stock">
          {lowStock.length === 0 ? (
            <Empty>Nothing is running low.</Empty>
          ) : (
            <ul className="divide-y divide-stone">
              {lowStock.map((v, index) => (
                <li
                  key={index}
                  className="flex items-center justify-between gap-4 py-3"
                >
                  <div className="min-w-0">
                    <Link
                      to={`/admin/products/${v.productId}`}
                      className="link-draw block truncate text-body"
                    >
                      {v.productName}
                    </Link>
                    <p className="text-small text-umber">
                      {v.color}, {v.size}
                    </p>
                  </div>
                  <p className="shrink-0 text-body tabular-nums text-error">
                    {v.stock} left
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="mt-4">
        <Panel title="Best sellers, last 30 days">
          {topProducts.length === 0 ? (
            <Empty>No paid orders in the last 30 days.</Empty>
          ) : (
            <ul className="divide-y divide-stone">
              {topProducts.map((p) => (
                <li
                  key={p.name}
                  className="flex items-center justify-between gap-4 py-3"
                >
                  <p className="min-w-0 truncate text-body">{p.name}</p>
                  <p className="shrink-0 text-small text-umber tabular-nums">
                    {p.units} sold, {formatPrice(p.revenueCents)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </main>
  );
}
