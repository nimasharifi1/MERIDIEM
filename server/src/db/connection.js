import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

/*
  Opens a SQLite database and applies our standard settings.
  Pass ':memory:' for a throwaway database (used by the tests).

  These settings are per connection, so they must be applied every time:
   - foreign_keys: SQLite does NOT enforce foreign keys unless you ask.
   - journal_mode WAL: readers and the writer do not block each other.
   - busy_timeout: wait up to 5s when the database is locked, instead of failing.
   - synchronous NORMAL: the standard safe pairing with WAL.
*/
export function openDatabase(file) {
  if (file !== ':memory:') {
    fs.mkdirSync(path.dirname(file), { recursive: true });
  }

  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  db.pragma('synchronous = NORMAL');
  return db;
}
