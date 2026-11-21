import { HttpError } from '../utils/httpError.js';
import { hashPassword, verifyPassword } from '../utils/password.js';

const MAX_ADDRESSES = 10;

const gone = () => new HttpError(404, 'not_found', 'Address not found.');

export function updateName(db, userId, name) {
  db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name, userId);
}

// Wrong current password is a 422 on that field, not a 401: the user is still signed in.
export async function changePassword(db, userId, currentPassword, newPassword) {
  const row = db
    .prepare('SELECT password_hash FROM users WHERE id = ?')
    .get(userId);
  if (!row || !(await verifyPassword(currentPassword, row.password_hash))) {
    throw new HttpError(
      422,
      'invalid_password',
      'Current password is incorrect.',
      {
        currentPassword: 'Current password is incorrect.',
      },
    );
  }
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(
    await hashPassword(newPassword),
    userId,
  );
}

/* ---------- addresses (every query is scoped to the signed-in user) ---------- */

export function listAddresses(db, userId) {
  return db
    .prepare(
      `SELECT id, label, full_name AS fullName, line1, line2, city, region,
              postal_code AS postalCode, country, phone, is_default AS isDefault
       FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id`,
    )
    .all(userId)
    .map((row) => ({ ...row, isDefault: row.isDefault === 1 }));
}

const fieldValues = (a) => [
  a.label,
  a.fullName,
  a.line1,
  a.line2,
  a.city,
  a.region,
  a.postalCode,
  a.country,
  a.phone,
];

export function createAddress(db, userId, input) {
  db.transaction(() => {
    const { n } = db
      .prepare('SELECT COUNT(*) AS n FROM addresses WHERE user_id = ?')
      .get(userId);
    if (n >= MAX_ADDRESSES) {
      throw new HttpError(
        422,
        'address_limit',
        `You can save up to ${MAX_ADDRESSES} addresses.`,
      );
    }

    const isDefault = input.isDefault || n === 0; // the first address is always the default
    if (isDefault)
      db.prepare('UPDATE addresses SET is_default = 0 WHERE user_id = ?').run(
        userId,
      );

    db.prepare(
      `INSERT INTO addresses (user_id, label, full_name, line1, line2, city, region, postal_code, country, phone, is_default)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(userId, ...fieldValues(input), Number(isDefault));
  })();
}

export function updateAddress(db, userId, id, input) {
  db.transaction(() => {
    const current = db
      .prepare('SELECT is_default FROM addresses WHERE id = ? AND user_id = ?')
      .get(id, userId);
    if (!current) throw gone();

    // The default cannot be unticked; choose another address as the default instead.
    const isDefault = input.isDefault || current.is_default === 1;
    if (isDefault)
      db.prepare('UPDATE addresses SET is_default = 0 WHERE user_id = ?').run(
        userId,
      );

    db.prepare(
      `UPDATE addresses SET label = ?, full_name = ?, line1 = ?, line2 = ?, city = ?, region = ?,
                            postal_code = ?, country = ?, phone = ?, is_default = ?
       WHERE id = ? AND user_id = ?`,
    ).run(...fieldValues(input), Number(isDefault), id, userId);
  })();
}

export function deleteAddress(db, userId, id) {
  db.transaction(() => {
    const current = db
      .prepare('SELECT is_default FROM addresses WHERE id = ? AND user_id = ?')
      .get(id, userId);
    if (!current) throw gone();

    db.prepare('DELETE FROM addresses WHERE id = ? AND user_id = ?').run(
      id,
      userId,
    );
    if (current.is_default === 1) {
      // Promote the newest remaining address (no rows → nothing happens).
      db.prepare(
        'UPDATE addresses SET is_default = 1 WHERE id = (SELECT MAX(id) FROM addresses WHERE user_id = ?)',
      ).run(userId);
    }
  })();
}
