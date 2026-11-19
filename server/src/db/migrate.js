import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_DIR = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  'migrations',
);

/*
  Applies every migration file that has not run yet, in filename order.
  Files must be named like 001_initial.sql, 002_something.sql.

  Each file runs inside one transaction together with its bookkeeping row,
  so a failing file leaves the database exactly as it was.
  Returns the list of file names that were applied this time.
*/
export function runMigrations(db, dir = DEFAULT_DIR) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name       TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    )
  `);

  const applied = new Set(
    db
      .prepare('SELECT name FROM schema_migrations')
      .all()
      .map((row) => row.name),
  );

  const files = fs
    .readdirSync(dir)
    .filter((file) => /^\d{3}_.+\.sql$/.test(file))
    .sort();

  const record = db.prepare('INSERT INTO schema_migrations (name) VALUES (?)');
  const ran = [];

  for (const file of files) {
    if (applied.has(file)) continue;

    const sql = fs.readFileSync(path.join(dir, file), 'utf8');
    const apply = db.transaction(() => {
      db.exec(sql);
      record.run(file);
    });

    try {
      apply();
    } catch (error) {
      throw new Error(`Migration ${file} failed: ${error.message}`, {
        cause: error,
      });
    }
    ran.push(file);
  }

  return ran;
}
