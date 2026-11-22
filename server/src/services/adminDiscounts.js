import { HttpError } from '../utils/httpError.js';

// camelCase API field → column. This map is also the whitelist for UPDATE.
const COLUMNS = {
  code: 'code',
  type: 'type',
  value: 'value',
  minSubtotalCents: 'min_subtotal_cents',
  maxUses: 'max_uses',
  startsAt: 'starts_at',
  expiresAt: 'expires_at',
  isActive: 'is_active',
};

const SELECT = `SELECT id, code, type, value, min_subtotal_cents AS minSubtotalCents, max_uses AS maxUses,
                       used_count AS usedCount, starts_at AS startsAt, expires_at AS expiresAt, is_active AS isActive
                FROM discount_codes`;

// The same questions the checkout asks (services/discounts.js), answered as one word for the list.
function statusOf(row, now) {
  if (!row.isActive) return 'disabled';
  if (row.startsAt && row.startsAt > now) return 'scheduled';
  if (row.expiresAt && row.expiresAt <= now) return 'expired';
  if (row.maxUses != null && row.usedCount >= row.maxUses) return 'used_up';
  return 'active';
}

const view = (row, now) => ({
  ...row,
  isActive: row.isActive === 1,
  status: statusOf({ ...row, isActive: row.isActive === 1 }, now),
});

// Rules about the final combination of fields.
function check(merged) {
  if (merged.type === 'percent' && merged.value > 100) {
    const message = 'A percentage cannot be more than 100.';
    throw new HttpError(422, 'validation_failed', message, { value: message });
  }
  if (
    merged.startsAt &&
    merged.expiresAt &&
    merged.startsAt >= merged.expiresAt
  ) {
    const message = 'The end must be after the start.';
    throw new HttpError(422, 'validation_failed', message, {
      expiresAt: message,
    });
  }
}

function guard(fn) {
  try {
    return fn();
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      const message = 'That code already exists.';
      throw new HttpError(409, 'conflict', message, { code: message });
    }
    if (error.code === 'SQLITE_CONSTRAINT_CHECK') {
      throw new HttpError(
        422,
        'invalid_value',
        'A value breaks a rule, for example a percentage above 100.',
      );
    }
    throw error;
  }
}

export function listDiscounts(db, now = new Date().toISOString()) {
  return db
    .prepare(`${SELECT} ORDER BY id DESC`)
    .all()
    .map((row) => view(row, now));
}

function getRow(db, id) {
  const row = db.prepare(`${SELECT} WHERE id = ?`).get(id);
  if (!row) throw new HttpError(404, 'not_found', 'Discount code not found.');
  return row;
}

export function createDiscount(db, input) {
  const merged = {
    minSubtotalCents: 0,
    maxUses: null,
    startsAt: null,
    expiresAt: null,
    isActive: true,
    ...input,
  };
  check(merged);

  const keys = Object.keys(COLUMNS);
  const sql = `INSERT INTO discount_codes (${keys.map((k) => COLUMNS[k]).join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`;
  return guard(() =>
    Number(
      db
        .prepare(sql)
        .run(
          ...keys.map((k) =>
            k === 'isActive' ? Number(merged[k]) : merged[k],
          ),
        ).lastInsertRowid,
    ),
  );
}

export function updateDiscount(db, id, patch) {
  const current = getRow(db, id);

  // Past orders and the use count refer to the code's text, so a used code keeps its name.
  if (
    patch.code !== undefined &&
    patch.code.toLowerCase() !== current.code.toLowerCase() &&
    current.usedCount > 0
  ) {
    const message =
      'This code has been used, so it cannot be renamed. Disable it and create a new one.';
    throw new HttpError(409, 'in_use', message, { code: message });
  }

  const defined = Object.fromEntries(
    Object.entries(patch).filter(
      ([key, value]) => key in COLUMNS && value !== undefined,
    ),
  );
  check({ ...current, isActive: current.isActive === 1, ...defined });

  const entries = Object.entries(defined);
  if (entries.length === 0) return;
  const sql = `UPDATE discount_codes SET ${entries.map(([key]) => `${COLUMNS[key]} = ?`).join(', ')} WHERE id = ?`;
  guard(() =>
    db
      .prepare(sql)
      .run(
        ...entries.map(([key, value]) =>
          key === 'isActive' ? Number(value) : value,
        ),
        id,
      ),
  );
}

export function deleteDiscount(db, id) {
  const current = getRow(db, id);
  if (current.usedCount > 0) {
    throw new HttpError(
      409,
      'in_use',
      'Orders used this code, so it cannot be deleted. Disable it instead.',
    );
  }
  db.prepare('DELETE FROM discount_codes WHERE id = ?').run(id);
}
