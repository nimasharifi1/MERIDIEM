import db from './index.js';

// Prints the database settings, every table and its row count.
// Read-only: it never changes anything.

const tables = db
  .prepare(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
  )
  .all();

console.log('\nSettings');
console.log(`  journal_mode : ${db.pragma('journal_mode', { simple: true })}`);
console.log(`  foreign_keys : ${db.pragma('foreign_keys', { simple: true })}`);

console.log(`\nTables (${tables.length})`);
for (const { name } of tables) {
  // Table names come from sqlite_master, not from user input.
  const { n } = db.prepare(`SELECT COUNT(*) AS n FROM "${name}"`).get();
  console.log(`  ${name.padEnd(24)} ${String(n).padStart(5)} rows`);
}

const problems = db.pragma('foreign_key_check');
console.log(
  `\nForeign key check: ${problems.length === 0 ? 'no problems' : `${problems.length} PROBLEMS`}`,
);
if (problems.length > 0) console.log(problems);

db.close();
