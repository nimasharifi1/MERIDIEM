import config from '../config.js';
import { openDatabase } from './connection.js';

// The one shared connection for the whole server.
// better-sqlite3 is synchronous, so a single connection is simple and fast,
// and a transaction can never be interleaved with another request's queries.
const db = openDatabase(config.databasePath);

export default db;
