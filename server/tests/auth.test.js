import { test } from 'node:test';
import assert from 'node:assert/strict';

import { openDatabase } from '../src/db/connection.js';
import { runMigrations } from '../src/db/migrate.js';
import { hashPassword, verifyPassword } from '../src/utils/password.js';
import { parseCookies, SESSION_COOKIE } from '../src/utils/cookies.js';
import {
  createSession,
  getSessionUser,
  deleteSession,
  deleteExpiredSessions,
} from '../src/services/sessions.js';
import { createAuth } from '../src/middleware/auth.js';

function freshDb() {
  const db = openDatabase(':memory:');
  runMigrations(db);
  return db;
}

function addUser(db, role = 'customer', email = 'a@example.com') {
  return Number(
    db
      .prepare(
        "INSERT INTO users (email, password_hash, name, role) VALUES (?, 'x', 'Test', ?)",
      )
      .run(email, role).lastInsertRowid,
  );
}

// Runs one middleware with a fake request and returns whatever it passed to next().
function run(middleware, req) {
  let passed;
  middleware(req, {}, (error) => {
    passed = error;
  });
  return passed;
}

test('passwords are salted, verify correctly, and malformed hashes are rejected', async () => {
  const a = await hashPassword('correct horse battery');
  const b = await hashPassword('correct horse battery');

  assert.match(a, /^scrypt\$32768\$8\$1\$/);
  assert.notEqual(a, b); // a fresh salt every time
  assert.equal(await verifyPassword('correct horse battery', a), true);
  assert.equal(await verifyPassword('wrong password', a), false);
  assert.equal(await verifyPassword('anything', 'not-a-hash'), false);
  assert.equal(await verifyPassword('anything', ''), false);
});

test('a session stores only the token hash and resolves to its user', () => {
  const db = freshDb();
  const userId = addUser(db);
  const { token, expiresAt } = createSession(db, userId);

  assert.ok(token.length >= 40);
  assert.ok(new Date(expiresAt) > new Date());
  assert.equal(
    db
      .prepare('SELECT COUNT(*) AS n FROM sessions WHERE token_hash = ?')
      .get(token).n,
    0,
  );

  assert.deepEqual(getSessionUser(db, token), {
    id: userId,
    email: 'a@example.com',
    name: 'Test',
    role: 'customer',
  });
});

test('unknown, expired, deleted and malformed tokens resolve to no user', () => {
  const db = freshDb();
  const userId = addUser(db);
  const { token } = createSession(db, userId);

  for (const bad of ['nope', '', undefined, null, 42])
    assert.equal(getSessionUser(db, bad), null);

  db.prepare(
    "UPDATE sessions SET expires_at = '2000-01-01T00:00:00.000Z'",
  ).run();
  assert.equal(getSessionUser(db, token), null);
  assert.equal(deleteExpiredSessions(db), 1);

  const second = createSession(db, userId);
  deleteSession(db, second.token);
  assert.equal(getSessionUser(db, second.token), null);
});

test('role changes apply on the next request, with no new login', () => {
  const db = freshDb();
  const userId = addUser(db, 'admin');
  const { token } = createSession(db, userId);

  assert.equal(getSessionUser(db, token).role, 'admin');
  db.prepare("UPDATE users SET role = 'customer' WHERE id = ?").run(userId);
  assert.equal(getSessionUser(db, token).role, 'customer');

  db.prepare('DELETE FROM users WHERE id = ?').run(userId); // sessions cascade
  assert.equal(getSessionUser(db, token), null);
});

test('cookie parsing survives malformed input', () => {
  assert.deepEqual(parseCookies('a=1; b=two%20words'), {
    a: '1',
    b: 'two words',
  });
  assert.deepEqual(parseCookies(undefined), {});
  assert.doesNotThrow(() => parseCookies('x=%E0%A4%A; =novalue; ;;'));
});

test('loadUser, requireAuth and requireAdmin guard correctly', () => {
  const db = freshDb();
  const customer = createSession(db, addUser(db, 'customer', 'c@example.com'));
  const admin = createSession(db, addUser(db, 'admin', 'admin@example.com'));
  const { loadUser, requireAuth, requireAdmin } = createAuth(db);

  const request = (token) => ({
    headers: { cookie: token ? `${SESSION_COOKIE}=${token}` : '' },
  });

  // Anonymous
  const anon = request();
  assert.equal(run(loadUser, anon), undefined);
  assert.equal(anon.user, null);
  assert.equal(run(requireAuth, anon).status, 401);
  assert.equal(run(requireAdmin, anon).status, 401);

  // Customer: signed in, but not an admin
  const asCustomer = request(customer.token);
  run(loadUser, asCustomer);
  assert.equal(asCustomer.user.role, 'customer');
  assert.equal(run(requireAuth, asCustomer), undefined);
  assert.equal(run(requireAdmin, asCustomer).status, 403);

  // Admin
  const asAdmin = request(admin.token);
  run(loadUser, asAdmin);
  assert.equal(run(requireAdmin, asAdmin), undefined);

  // A forged cookie is the same as no cookie
  const forged = request('forged-token');
  run(loadUser, forged);
  assert.equal(forged.user, null);
});
