import { Router } from 'express';

import { parse } from '../utils/validate.js';
import { HttpError } from '../utils/httpError.js';
import { orderParam } from '../schemas/checkout.js';
import { getOrderFor, listOrders } from '../services/orders.js';

/*
  Mounted in app.js as  app.use('/api/orders', createOrdersRouter({ db, requireAuth }))
   - GET /            the signed-in user's orders (needs sign-in)
   - GET /:orderNumber one order: for its owner, or for a guest holding ?token=...
  Someone who may not see an order gets the same 404 as for a number that does not exist.
*/
export function createOrdersRouter({ db, requireAuth }) {
  const router = Router();

  router.get('/', requireAuth, (req, res) => {
    res.json({ items: listOrders(db, req.user.id) });
  });

  router.get('/:orderNumber', (req, res) => {
    const { orderNumber } = parse(orderParam, req.params);
    const token =
      typeof req.query.token === 'string' ? req.query.token : undefined;
    const order = getOrderFor(db, orderNumber, { userId: req.user?.id, token });
    if (!order) throw new HttpError(404, 'not_found', 'Order not found.');
    res.json({ order });
  });

  return router;
}
