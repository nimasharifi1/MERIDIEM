import { Router } from 'express';

import { limiter } from '../middleware/rateLimit.js';
import { parse } from '../utils/validate.js';
import { contactBody, newsletterBody } from '../schemas/public.js';
import { saveMessage, subscribe } from '../services/inbox.js';

/*
  Mounted in app.js as  app.use('/api', createPublicRouter({ db }))
  Open to everyone, so each route is rate limited per IP (in memory).
  Both answer 204 with no body, whatever happened to the data: a repeat subscriber
  and a bot that fell into the honeypot look exactly like a normal success.
*/
export function createPublicRouter({ db, limits = {} }) {
  const router = Router();
  const HOUR = 60 * 60_000;

  router.post(
    '/newsletter',
    limiter(limits.newsletter ?? 10, HOUR),
    (req, res) => {
      subscribe(db, parse(newsletterBody, req.body).email);
      res.status(204).end();
    },
  );

  router.post('/contact', limiter(limits.contact ?? 5, HOUR), (req, res) => {
    const { website, ...message } = parse(contactBody, req.body);
    if (!website) saveMessage(db, message);
    res.status(204).end();
  });

  return router;
}
