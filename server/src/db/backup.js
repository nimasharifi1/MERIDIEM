import fs from 'node:fs';
import path from 'node:path';

import config from '../config.js';
import db from './index.js';

// Writes a consistent copy of the live database (safe while the server runs).
// shortcut: old backups are never deleted; prune the folder by hand or add a cron job.
const folder = path.join(path.dirname(config.databasePath), 'backups');
fs.mkdirSync(folder, { recursive: true });

const file = path.join(
  folder,
  `meridiem-${new Date().toISOString().replace(/[:.]/g, '-')}.db`,
);
await db.backup(file);
db.close();
console.log(`Backup written: ${file}`);
