import { Router } from 'express';

const router = Router();

// GET /api/health  →  confirms the server is up. Used by you now, and by
// hosting platforms later. It deliberately exposes nothing sensitive.
router.get('/', (req, res) => {
  res.json({
    status: 'ok',
    uptimeSeconds: Math.round(process.uptime()),
    time: new Date().toISOString(),
  });
});

export default router;
