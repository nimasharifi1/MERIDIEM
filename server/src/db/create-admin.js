import db from './index.js';
import { runMigrations } from './migrate.js';
import { ensureAdmin } from '../services/users.js';
import { HttpError } from '../utils/httpError.js';

// Usage (reads ADMIN_EMAIL and ADMIN_PASSWORD from .env):
//   npm --prefix server run admin:create
//   npm --prefix server run admin:create -- --reset-password

const MESSAGES = {
  created: 'Admin account created.',
  promoted: 'That customer is now an admin. Their password was not changed.',
  unchanged: 'That account is already an admin. Nothing changed.',
  password_reset: 'Password replaced and all sessions for that account ended.',
};

runMigrations(db);

try {
  const result = await ensureAdmin(
    db,
    {
      email: process.env.ADMIN_EMAIL ?? '',
      password: process.env.ADMIN_PASSWORD ?? '',
    },
    { resetPassword: process.argv.includes('--reset-password') },
  );
  console.log(MESSAGES[result]);
} catch (error) {
  if (!(error instanceof HttpError)) throw error;
  console.error(
    'Cannot create the admin account. Set ADMIN_EMAIL and ADMIN_PASSWORD in .env:',
  );
  for (const [field, message] of Object.entries(error.fields ?? {}))
    console.error(`  ${field}: ${message}`);
  process.exitCode = 1;
} finally {
  db.close();
}
