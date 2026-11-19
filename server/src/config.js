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

function readSessionSecret() {
  const secret = process.env.SESSION_SECRET ?? '';
  if (secret.length < 32) {
    fail(
      'SESSION_SECRET is missing or shorter than 32 characters.\n' +
        "Generate one with: node -e \"console.log(require('crypto').randomBytes(48).toString('hex'))\"\n" +
        'and put it in your .env file.',
    );
  }
  if (secret.startsWith('replace-with')) {
    fail(
      'SESSION_SECRET is still the placeholder from .env.example. Replace it with a real random value.',
    );
  }
  return secret;
}

function readDatabasePath() {
  const raw = process.env.DATABASE_PATH?.trim() || 'data/meridiem.db';
  return path.isAbsolute(raw) ? raw : path.resolve(serverRoot, raw);
}

const nodeEnv = process.env.NODE_ENV ?? 'development';

const config = Object.freeze({
  nodeEnv,
  isProduction: nodeEnv === 'production',
  port: readPort(),
  sessionSecret: readSessionSecret(),
  databasePath: readDatabasePath(),
});

export default config;
