import config from './config.js';
import db from './db/index.js';
import { runMigrations } from './db/migrate.js';
import { seedCatalog } from './db/seed/seed.js';
import { deleteExpiredSessions } from './services/sessions.js';
import { choosePayments } from './services/payments/index.js';
import { expireStale } from './services/checkout.js';
import { createApp } from './app.js';
import { ensureAdmin } from './services/users.js';
import { linkProductImages } from './db/link-product-images.js';

// Bring the database up to date before accepting requests.
// This is idempotent: with nothing new to apply, it does nothing.
const applied = runMigrations(db);
applied.forEach((name) => console.log(`Applied migration ${name}`));
if (config.bootstrapAdmin) {
  const result = await ensureAdmin(
    db,
    {
      email: config.adminEmail,
      password: config.adminPassword,
    },
    { resetPassword: config.adminResetPassword },
  );

  console.log(`Admin bootstrap: ${result}`);
}
// Seeding only adds what is missing, so repeating it on every start is harmless.
if (config.seedDemoData) {
  seedCatalog(db);
  console.log('Sample catalog loaded');
}
if (config.isProduction) {
  linkProductImages(db);
}
// Expired sessions are already ignored; this only keeps the table small.
// shortcut: runs at startup only; add a daily timer if the server stays up for weeks.
deleteExpiredSessions(db);

const payments = choosePayments(config);
const app = createApp({ payments });

// Checkouts nobody finished keep their stock reserved; this releases (or confirms) them.
const sweep = () =>
  expireStale(db, payments).catch((error) => console.error('[sweep]', error));
sweep();
setInterval(sweep, 5 * 60_000).unref();

const server = app.listen(config.port, () => {
  console.log(
    `Meridiem API listening on http://localhost:${config.port} (${config.nodeEnv})`,
  );
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(
      `Port ${config.port} is already in use. Is another server still running?`,
    );
  } else {
    console.error(error);
  }
  process.exit(1);
});

// Close cleanly on Ctrl+C or when a host stops the process: stop taking new
// requests, then close the database so SQLite can finish writing. The timer is
// a safety net so a stuck connection cannot keep the process alive forever.
function shutdown(signal) {
  console.log(`\n${signal} received, shutting down.`);
  server.close(() => {
    db.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
