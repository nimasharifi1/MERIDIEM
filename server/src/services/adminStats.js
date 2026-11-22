import { LOW_STOCK } from './adminCatalog.js';

const STATUSES = [
  'pending',
  'paid',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
  'refunded',
];
const DAY = 86_400_000;

// Revenue and order counts only include orders that were actually paid
// (cancelled, failed and refunded orders do not count).
const PAID = "payment_status = 'paid'";

/*
  Everything the dashboard shows, in one call. The windows are rolling
  ("the last 7 days"), so no time zone is involved; the daily series uses UTC dates.
  shortcut: top products add up line prices before discounts and shipping.
  `now` can be passed in by tests.
*/
export function dashboardStats(db, now = new Date()) {
  const since = (days) => new Date(now.getTime() - days * DAY).toISOString();

  const paid = (from) =>
    db
      .prepare(
        `SELECT COALESCE(SUM(total_cents), 0) AS cents, COUNT(*) AS n FROM orders WHERE ${PAID} AND created_at >= ?`,
      )
      .get(from);
  const week = paid(since(7));
  const month = paid(since(30));
  const all = db
    .prepare(
      `SELECT COALESCE(SUM(total_cents), 0) AS cents, COUNT(*) AS n FROM orders WHERE ${PAID}`,
    )
    .get();

  const byStatus = Object.fromEntries(STATUSES.map((status) => [status, 0]));
  for (const row of db
    .prepare('SELECT status, COUNT(*) AS n FROM orders GROUP BY status')
    .all()) {
    byStatus[row.status] = row.n;
  }

  const customers = db
    .prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'customer'")
    .get().n;
  const newCustomers = db
    .prepare(
      "SELECT COUNT(*) AS n FROM users WHERE role = 'customer' AND created_at >= ?",
    )
    .get(since(30)).n;

  const productCounts = { active: 0, archived: 0 };
  for (const row of db
    .prepare('SELECT is_active, COUNT(*) AS n FROM products GROUP BY is_active')
    .all()) {
    productCounts[row.is_active === 1 ? 'active' : 'archived'] = row.n;
  }

  // Stock alerts only look at products that are on sale.
  const activeVariants =
    'FROM product_variants v JOIN products p ON p.id = v.product_id WHERE p.is_active = 1';
  const outOfStockVariants = db
    .prepare(`SELECT COUNT(*) AS n ${activeVariants} AND v.stock = 0`)
    .get().n;
  const lowStockVariants = db
    .prepare(
      `SELECT COUNT(*) AS n ${activeVariants} AND v.stock BETWEEN 1 AND ?`,
    )
    .get(LOW_STOCK).n;

  const lowStock = db
    .prepare(
      `SELECT p.id AS productId, p.name AS productName, col.name AS color, v.size, v.stock
       FROM product_variants v
       JOIN products p ON p.id = v.product_id
       JOIN colors col ON col.id = v.color_id
       WHERE p.is_active = 1 AND v.stock BETWEEN 1 AND ?
       ORDER BY v.stock, p.name, v.id LIMIT 10`,
    )
    .all(LOW_STOCK);

  const recentOrders = db
    .prepare(
      `SELECT order_number AS orderNumber, email, status, total_cents AS totalCents, created_at AS createdAt
       FROM orders ORDER BY created_at DESC, id DESC LIMIT 8`,
    )
    .all();

  const topProducts = db
    .prepare(
      `SELECT oi.product_name AS name, SUM(oi.quantity) AS units, SUM(oi.quantity * oi.unit_price_cents) AS revenueCents
       FROM order_items oi JOIN orders o ON o.id = oi.order_id
       WHERE o.payment_status = 'paid' AND o.created_at >= ?
       GROUP BY oi.product_name
       ORDER BY units DESC, revenueCents DESC, name LIMIT 5`,
    )
    .all(since(30));

  // Last 14 days (UTC dates), with zeros for days without sales, ready to draw as bars.
  const days = Array.from({ length: 14 }, (_, i) =>
    new Date(now.getTime() - (13 - i) * DAY).toISOString().slice(0, 10),
  );
  const dayRows = new Map(
    db
      .prepare(
        `SELECT substr(created_at, 1, 10) AS day, SUM(total_cents) AS cents, COUNT(*) AS n
         FROM orders WHERE ${PAID} AND created_at >= ? GROUP BY day`,
      )
      .all(`${days[0]}T00:00:00.000Z`)
      .map((row) => [row.day, row]),
  );
  const revenueByDay = days.map((date) => ({
    date,
    revenueCents: dayRows.get(date)?.cents ?? 0,
    orders: dayRows.get(date)?.n ?? 0,
  }));

  return {
    revenue: {
      last7DaysCents: week.cents,
      last30DaysCents: month.cents,
      allTimeCents: all.cents,
    },
    orders: {
      last7Days: week.n,
      last30Days: month.n,
      allTime: all.n,
      byStatus,
    },
    customers: { total: customers, last30Days: newCustomers },
    products: { ...productCounts, outOfStockVariants, lowStockVariants },
    lowStock,
    recentOrders,
    topProducts,
    revenueByDay,
  };
}
