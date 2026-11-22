import { HttpError } from '../utils/httpError.js';
import { like } from './adminCatalog.js';

/* ---------- public: what the storefront forms write ---------- */

// OR IGNORE: the column is UNIQUE and NOCASE, so a repeat sign-up changes nothing.
export function subscribe(db, email) {
  db.prepare(
    'INSERT OR IGNORE INTO newsletter_subscribers (email) VALUES (?)',
  ).run(email);
}

export function saveMessage(db, { name, email, message }) {
  db.prepare(
    'INSERT INTO contact_messages (name, email, message) VALUES (?, ?, ?)',
  ).run(name, email, message);
}

/* ---------- admin: reading and deleting ---------- */

function page(db, countSql, params, f) {
  const total = db.prepare(countSql).get(...params).n;
  const pageCount = Math.max(1, Math.ceil(total / f.pageSize));
  const current = Math.min(f.page, pageCount);
  return {
    total,
    pageCount,
    page: current,
    offset: (current - 1) * f.pageSize,
  };
}

export function listMessages(db, f) {
  const p = page(db, 'SELECT COUNT(*) AS n FROM contact_messages', [], f);
  const items = db
    .prepare(
      'SELECT id, name, email, message, created_at AS createdAt FROM contact_messages ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?',
    )
    .all(f.pageSize, p.offset);
  return {
    items,
    total: p.total,
    page: p.page,
    pageCount: p.pageCount,
    pageSize: f.pageSize,
  };
}

export function listSubscribers(db, f) {
  const where = f.q ? "WHERE email LIKE ? ESCAPE '\\'" : '';
  const params = f.q ? [like(f.q)] : [];
  const p = page(
    db,
    `SELECT COUNT(*) AS n FROM newsletter_subscribers ${where}`,
    params,
    f,
  );
  const items = db
    .prepare(
      `SELECT id, email, created_at AS createdAt FROM newsletter_subscribers ${where} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`,
    )
    .all(...params, f.pageSize, p.offset);
  return {
    items,
    total: p.total,
    page: p.page,
    pageCount: p.pageCount,
    pageSize: f.pageSize,
  };
}

export function deleteMessage(db, id) {
  if (
    db.prepare('DELETE FROM contact_messages WHERE id = ?').run(id).changes ===
    0
  ) {
    throw new HttpError(404, 'not_found', 'Message not found.');
  }
}

export function deleteSubscriber(db, id) {
  if (
    db.prepare('DELETE FROM newsletter_subscribers WHERE id = ?').run(id)
      .changes === 0
  ) {
    throw new HttpError(404, 'not_found', 'Subscriber not found.');
  }
}
