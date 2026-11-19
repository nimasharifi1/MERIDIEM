import { Router } from 'express';
import db from '../db/index.js';

const router = Router();

// GET /api/health  →  confirms the server and the database are up.
// Used by you now, and by hosting platforms later.
// It deliberately exposes nothing sensitive.
router.get('/', (req, res) => {
  const { migrations } = db
    .prepare('SELECT COUNT(*) AS migrations FROM schema_migrations')
    .get();

  res.json({
    status: 'ok',
    database: { ok: true, migrations },
    uptimeSeconds: Math.round(process.uptime()),
    time: new Date().toISOString(),
  });
});

export default router;
