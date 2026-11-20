import { hashPassword, verifyPassword } from '../utils/password.js';
import { HttpError } from '../utils/httpError.js';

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
