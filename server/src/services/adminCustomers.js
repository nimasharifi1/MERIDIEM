import { like } from './adminCatalog.js';

const ORDER = {
  newest: 'u.created_at DESC, u.id DESC',
  name: 'u.name COLLATE NOCASE, u.id',
  spent: 'spentCents DESC, u.id',
};

/*
  Registered customers (admins are not listed). "Paid orders" and "spent" count only orders
  whose payment is paid, so failed attempts and refunds do not inflate them.
  Guests have no account, so they appear in Orders but not here.
*/
export function listCustomers(db, f) {
  const where = ["u.role = 'customer'"];
  const params = [];
  if (f.q) {
    where.push("(u.name LIKE ? ESCAPE '\\' OR u.email LIKE ? ESCAPE '\\')");
    const term = like(f.q);
    params.push(term, term);
  }
  const clause = `WHERE ${where.join(' AND ')}`;

  const total = db
    .prepare(`SELECT COUNT(*) AS n FROM users u ${clause}`)
    .get(...params).n;
  const pageCount = Math.max(1, Math.ceil(total / f.pageSize));
  const page = Math.min(f.page, pageCount);

  const items = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.created_at AS createdAt,
              (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id AND o.payment_status = 'paid') AS paidOrders,
              (SELECT COALESCE(SUM(o.total_cents), 0) FROM orders o WHERE o.user_id = u.id AND o.payment_status = 'paid') AS spentCents
       FROM users u ${clause}
       ORDER BY ${ORDER[f.sort]}
       LIMIT ? OFFSET ?`,
    )
    .all(...params, f.pageSize, (page - 1) * f.pageSize);

  return { items, total, page, pageCount, pageSize: f.pageSize };
}
