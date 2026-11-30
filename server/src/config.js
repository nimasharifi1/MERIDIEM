import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Reads and validates environment variables ONCE, at startup.
// Every other file imports this object instead of touching process.env,
// so there is one place to see which settings exist.

// The server/ folder (this file is server/src/config.js).
const serverRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
);

function fail(message) {
  console.error(`\nConfiguration error: ${message}\n`);
  process.exit(1);
}

function readPort() {
  const raw = process.env.PORT ?? '3001';
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    fail(`PORT must be a whole number between 1 and 65535 (got "${raw}").`);
  }
  return port;
}

// How many reverse proxies sit between the internet and this server.
// 0 = none (development). Too high lets visitors fake their IP address.
function readTrustProxy() {
  const raw = process.env.TRUST_PROXY ?? '0';
  const hops = Number(raw);
  if (!Number.isInteger(hops) || hops < 0 || hops > 5) {
    fail(`TRUST_PROXY must be a whole number from 0 to 5 (got "${raw}").`);
  }
  return hops;
}

function readDatabasePath() {
  const raw = process.env.DATABASE_PATH?.trim() || 'data/meridiem.db';
  return path.isAbsolute(raw) ? raw : path.resolve(serverRoot, raw);
}

// PayPal keys are optional. With both set, checkout uses PayPal; "live" (real money) only in production.
function readPaypal(isProduction) {
  const clientId = process.env.PAYPAL_CLIENT_ID?.trim() ?? '';
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET?.trim() ?? '';
  const env = process.env.PAYPAL_ENV?.trim() || 'sandbox';
  if (!clientId && !clientSecret) return null;
  if (!clientId || !clientSecret)
    fail('PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET must be set together.');
  if (env !== 'sandbox' && env !== 'live')
    fail(`PAYPAL_ENV must be "sandbox" or "live" (got "${env}").`);
  if (env === 'live' && !isProduction)
    fail('PAYPAL_ENV=live is only allowed when NODE_ENV=production.');
  return { clientId, clientSecret, env };
}

const nodeEnv = process.env.NODE_ENV ?? 'development';

const config = Object.freeze({
  bootstrapAdmin: process.env.BOOTSTRAP_ADMIN === 'true',
  adminEmail: process.env.ADMIN_EMAIL?.trim() ?? '',
  adminPassword: process.env.ADMIN_PASSWORD ?? '',
  adminResetPassword: process.env.ADMIN_RESET_PASSWORD === 'true',
  nodeEnv,
  isProduction: nodeEnv === 'production',
  port: readPort(),
  trustProxy: readTrustProxy(),
  paypal: readPaypal(nodeEnv === 'production'),
  // Demo switch: keeps the labelled payment simulation on in production. No money ever moves.
  simulatePayments: process.env.ALLOW_PAYMENT_SIMULATION === 'true',
  // Website addresses (comma separated, e.g. https://meridiem.vercel.app) allowed to call this API from a browser.
  allowedOrigins: (process.env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/$/, ''))
    .filter(Boolean),
  // Demo hosting with a throwaway disk: load the sample catalog at start-up (safe to repeat).
  seedDemoData: process.env.SEED_DEMO_DATA === 'true',
  databasePath: readDatabasePath(),
  // The built storefront (npm run build). Express serves it in production only.
  clientDist: path.resolve(serverRoot, '../client/dist'),
});

export default config;
