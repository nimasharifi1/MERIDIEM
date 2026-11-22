import { Router } from 'express';

import { parse } from '../utils/validate.js';
import { idParam } from '../schemas/account.js';
import { adminCustomerQuery } from '../schemas/adminOrders.js';
import {
  deleteMessage,
  deleteSubscriber,
  listMessages,
  listSubscribers,
} from '../services/inbox.js';

// Reuse the customers query shape (q, page, pageSize); `sort` is accepted and ignored here.
// Mounted inside the admin router (routes/admin.js), so the admin lock already applies.
export function createAdminInboxRouter({ db }) {
  const router = Router();
  const idOf = (req) => parse(idParam, req.params).id;

  router.get('/messages', (req, res) => {
    res.json(listMessages(db, parse(adminCustomerQuery, req.query)));
  });

  router.delete('/messages/:id', (req, res) => {
    deleteMessage(db, idOf(req));
    res.status(204).end();
  });

  router.get('/subscribers', (req, res) => {
    res.json(listSubscribers(db, parse(adminCustomerQuery, req.query)));
  });

  router.delete('/subscribers/:id', (req, res) => {
    deleteSubscriber(db, idOf(req));
    res.status(204).end();
  });

  return router;
}
