import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);

// Cost parameters. They are written into every stored hash, so raising them
// later only affects new hashes; old ones keep verifying with their own values.
const N = 32768;
const R = 8;
const P = 1;
const KEY_LENGTH = 64;

// scrypt needs about 128 * N * r bytes; allow double, since Node's default limit is lower.
const options = (n, r, p) => ({ N: n, r, p, maxmem: 256 * n * r });

// → "scrypt$32768$8$1$<salt base64>$<hash base64>"
export async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password, salt, KEY_LENGTH, options(N, R, P));
  return `scrypt$${N}$${R}$${P}$${salt.toString('base64')}$${hash.toString('base64')}`;
}

export async function verifyPassword(password, stored) {
  const [scheme, n, r, p, salt, hash] = stored.split('$');
  if (scheme !== 'scrypt' || !salt || !hash) return false;

  const expected = Buffer.from(hash, 'base64');
  const actual = await scryptAsync(
    password,
    Buffer.from(salt, 'base64'),
    expected.length,
    options(+n, +r, +p),
  );
  return timingSafeEqual(actual, expected);
}
