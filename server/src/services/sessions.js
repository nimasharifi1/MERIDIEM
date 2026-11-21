import { createHash, randomBytes } from 'node:crypto';

// The browser holds the token; the database holds only its hash.
// shortcut: fixed lifetime, no sliding renewal; add one if users complain about re-logins.
export const SESSION_DAYS = 14;

const hash = (token) => createHash('sha256').update(token).digest('hex');

// Returns { token, expiresAt }. The token goes into the cookie and is never stored.
export function createSession(db, userId) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(
    Date.now() + SESSION_DAYS * 86_400_000,
  ).toISOString();
  db.prepare(
    'INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)',
  ).run(hash(token), userId, expiresAt);
  return { token, expiresAt };
}

// The user behind a token, or null (unknown, expired or malformed).
// Name and role are read fresh from `users` every time, so changes apply immediately.
export function getSessionUser(db, token) {
  if (typeof token !== 'string' || token === '') return null;
  return (
    db
      .prepare(
        `SELECT u.id, u.email, u.name, u.role
         FROM sessions s JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ? AND s.expires_at > ?`,
      )
      .get(hash(token), new Date().toISOString()) ?? null
  );
}

export function deleteSession(db, token) {
  if (typeof token === 'string' && token !== '') {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hash(token));
  }
}

// Ends every session of a user except the one making the request
// (used after a password change).
export function deleteOtherSessions(db, userId, keepToken) {
  db.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?').run(
    userId,
    hash(String(keepToken)),
  );
}

// Housekeeping: expired rows are already ignored above, this only keeps the table small.
export function deleteExpiredSessions(db) {
  return db
    .prepare('DELETE FROM sessions WHERE expires_at <= ?')
    .run(new Date().toISOString()).changes;
}
