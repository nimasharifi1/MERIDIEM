import config from '../../config.js';
import db from '../index.js';
import { runMigrations } from '../migrate.js';
import { seedCatalog, countRows } from './seed.js';

// Usage:
//   npm --prefix server run seed          load missing data, never overwrite
//   npm --prefix server run seed:reset    wipe catalog tables, then reload

if (config.isProduction) {
  console.error(
    'Refusing to seed: NODE_ENV is "production". The seed creates demo data and demo discount codes.',
  );
  process.exit(1);
}

const reset = process.argv.includes('--reset');

// Make sure the schema is current, so the seed also works on a fresh database.
runMigrations(db).forEach((name) => console.log(`Applied migration ${name}`));

const before = countRows(db);
const after = seedCatalog(db, { reset });

console.log(
  reset
    ? '\nCatalog wiped and reloaded.'
    : '\nSeed finished (existing rows were left untouched).',
);
console.log('\nTable'.padEnd(26) + 'before'.padStart(8) + 'after'.padStart(8));
for (const table of Object.keys(after)) {
  console.log(
    `  ${table.padEnd(22)}${String(before[table]).padStart(8)}${String(after[table]).padStart(8)}`,
  );
}

db.close();
