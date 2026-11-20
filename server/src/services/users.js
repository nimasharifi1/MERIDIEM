import { hashPassword, verifyPassword } from '../utils/password.js';
import { HttpError } from '../utils/httpError.js';
import { parse } from '../utils/validate.js';
import { adminBody } from '../schemas/auth.js';

// Hashed once at startup. Used when an email is unknown, so "no such user"
// takes as long as "wrong password" and response time reveals nothing.
const dummyHash = hashPassword('timing-equalizer');

// Creates a customer. The unique email index settles races between two signups.
export async function registerUser(db, { name, email, password }) {
  const hash = await hashPassword(password);
  try {
    const id = Number(
      db
        .prepare(
          'INSERT INTO users (email, password_hash, name) VALUES (?, ?, ?)',
        )
        .run(email, hash, name).lastInsertRowid,
    );
    return { id, email, name, role: 'customer' };
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      throw new HttpError(
        409,
        'email_taken',
        'An account with this email already exists.',
        {
          email: 'This email is already registered.',
        },
      );
    }
    throw error;
  }
}

// Returns the public user, or throws the same 401 for a wrong password and an unknown email.
export async function authenticate(db, email, password) {
  const row = db
    .prepare(
      'SELECT id, email, name, role, password_hash FROM users WHERE email = ?',
    )
    .get(email);
  const matches = await verifyPassword(
    password,
    row?.password_hash ?? (await dummyHash),
  );

  if (!row || !matches) {
    throw new HttpError(
      401,
      'invalid_credentials',
      'Email or password is incorrect.',
    );
  }
  return { id: row.id, email: row.email, name: row.name, role: row.role };
}

/*
  Makes sure the owner's admin account exists. Used only by the create-admin command,
  never by a route. Returns what happened:
    'created' | 'promoted' (a customer became admin) | 'unchanged' | 'password_reset'
  An existing account's password changes only with { resetPassword: true },
  and that also ends all of its sessions.
*/
export async function ensureAdmin(db, input, { resetPassword = false } = {}) {
  const { email, password } = parse(adminBody, input);
  const existing = db
    .prepare('SELECT id, role FROM users WHERE email = ?')
    .get(email);

  if (!existing) {
    db.prepare(
      "INSERT INTO users (email, password_hash, name, role) VALUES (?, ?, 'Admin', 'admin')",
    ).run(email, await hashPassword(password));
    return 'created';
  }

  if (resetPassword) {
    db.prepare(
      "UPDATE users SET password_hash = ?, role = 'admin' WHERE id = ?",
    ).run(await hashPassword(password), existing.id);
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(existing.id);
    return 'password_reset';
  }

  if (existing.role !== 'admin') {
    db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(existing.id);
    return 'promoted';
  }
  return 'unchanged';
}
