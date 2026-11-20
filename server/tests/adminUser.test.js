import { test } from 'node:test';
import assert from 'node:assert/strict';

import { openDatabase } from '../src/db/connection.js';
import { runMigrations } from '../src/db/migrate.js';
import {
  ensureAdmin,
  authenticate,
  registerUser,
} from '../src/services/users.js';
import { createSession, getSessionUser } from '../src/services/sessions.js';
import { HttpError } from '../src/utils/httpError.js';

const ADMIN = { email: 'Owner@Example.com', password: 'a-long-admin-password' };

function freshDb() {
  const db = openDatabase(':memory:');
  runMigrations(db);
  return db;
}

const roleOf = (db, email) =>
  db.prepare('SELECT role FROM users WHERE email = ?').get(email)?.role;
const unauthorized = (error) =>
  error instanceof HttpError && error.status === 401;

test('creates an admin who can sign in and gets the admin role in a session', async () => {
  const db = freshDb();
  assert.equal(await ensureAdmin(db, ADMIN), 'created');

  const user = await authenticate(db, 'owner@example.com', ADMIN.password);
  assert.equal(user.role, 'admin');

  const { token } = createSession(db, user.id);
  assert.equal(getSessionUser(db, token).role, 'admin');
});

test('running it again changes nothing, even with a different password', async () => {
  const db = freshDb();
  await ensureAdmin(db, ADMIN);

  assert.equal(
    await ensureAdmin(db, { ...ADMIN, password: 'another-long-password' }),
    'unchanged',
  );
  await authenticate(db, 'owner@example.com', ADMIN.password); // the old password still works
  await assert.rejects(
    authenticate(db, 'owner@example.com', 'another-long-password'),
    unauthorized,
  );
});

test('an existing customer is promoted without touching their password', async () => {
  const db = freshDb();
  await registerUser(db, {
    name: 'Amelie',
    email: 'owner@example.com',
    password: 'customer password',
  });

  assert.equal(await ensureAdmin(db, ADMIN), 'promoted');
  assert.equal(roleOf(db, 'owner@example.com'), 'admin');
  await authenticate(db, 'owner@example.com', 'customer password');
});

test('--reset-password replaces the password and ends existing sessions', async () => {
  const db = freshDb();
  await ensureAdmin(db, ADMIN);
  const user = await authenticate(db, 'owner@example.com', ADMIN.password);
  const { token } = createSession(db, user.id);

  assert.equal(
    await ensureAdmin(
      db,
      { ...ADMIN, password: 'brand-new-password' },
      { resetPassword: true },
    ),
    'password_reset',
  );
  await assert.rejects(
    authenticate(db, 'owner@example.com', ADMIN.password),
    unauthorized,
  );
  await authenticate(db, 'owner@example.com', 'brand-new-password');
  assert.equal(getSessionUser(db, token), null);
});

test('weak passwords, bad emails and the placeholder are refused and create nothing', async () => {
  const db = freshDb();
  const refused = (error) => error instanceof HttpError && error.status === 422;

  await assert.rejects(
    ensureAdmin(db, { ...ADMIN, password: 'short' }),
    refused,
  );
  await assert.rejects(ensureAdmin(db, { ...ADMIN, email: 'nope' }), refused);
  await assert.rejects(
    ensureAdmin(db, { ...ADMIN, password: 'replace-with-a-strong-password' }),
    refused,
  );
  await assert.rejects(ensureAdmin(db, { email: '', password: '' }), refused);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM users').get().n, 0);
});
