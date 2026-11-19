import db from './index.js';
import { runMigrations } from './migrate.js';

const ran = runMigrations(db);

if (ran.length === 0) {
  console.log('Database is up to date. No migrations to run.');
} else {
  ran.forEach((name) => console.log(`Applied ${name}`));
}

db.close();
