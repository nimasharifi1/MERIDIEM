import { Router } from 'express';

import { limiter } from '../middleware/rateLimit.js';
import { parse } from '../utils/validate.js';
import { SESSION_COOKIE, parseCookies } from '../utils/cookies.js';
import {
  addressBody,
  idParam,
  passwordBody,
  profileBody,
} from '../schemas/account.js';
import {
  changePassword,
  createAddress,
  deleteAddress,
  listAddresses,
  updateAddress,
  updateName,
} from '../services/account.js';
import { deleteOtherSessions } from '../services/sessions.js';

/*
  Mounted in app.js as:  app.use('/api/account', requireAuth, createAccountRouter({ db }))
  so every route here already has req.user, and acts only on that user's own data.
  Changes answer 204 (no body); the frontend refetches what it shows.
*/
export function createAccountRouter({ db }) {
  const router = Router();

  router.patch('/', (req, res) => {
    const { name } = parse(profileBody, req.body);
    updateName(db, req.user.id, name);
    res.json({ user: { ...req.user, name } });
  });

  // Rate limited: a stolen session must not be able to guess the current password.
  router.patch('/password', limiter(10, 15 * 60_000), async (req, res) => {
    const { currentPassword, newPassword } = parse(passwordBody, req.body);
    await changePassword(db, req.user.id, currentPassword, newPassword);
    // Sign out every other device; this one stays signed in.
    deleteOtherSessions(
      db,
      req.user.id,
      parseCookies(req.headers.cookie)[SESSION_COOKIE],
    );
    res.status(204).end();
  });

  router.get('/addresses', (req, res) => {
    res.json({ items: listAddresses(db, req.user.id) });
  });

  router.post('/addresses', (req, res) => {
    createAddress(db, req.user.id, parse(addressBody, req.body));
    res.status(204).end();
  });

  router.put('/addresses/:id', (req, res) => {
    const { id } = parse(idParam, req.params);
    updateAddress(db, req.user.id, id, parse(addressBody, req.body));
    res.status(204).end();
  });

  router.delete('/addresses/:id', (req, res) => {
    const { id } = parse(idParam, req.params);
    deleteAddress(db, req.user.id, id);
    res.status(204).end();
  });

  return router;
}
