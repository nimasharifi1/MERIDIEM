import { Router } from 'express';

import { limiter } from '../middleware/rateLimit.js';
import { parse } from '../utils/validate.js';
import { parseCookies } from '../utils/cookies.js';
import {
  orderParam,
  paymentBody,
  placeOrderBody,
} from '../schemas/checkout.js';
import { CART_COOKIE, findCartId } from '../services/cart.js';
import {
  cancelPayment,
  capturePayment,
  checkoutOptions,
  placeOrder,
} from '../services/checkout.js';

/*
  Mounted in app.js as  app.use('/api/checkout', createCheckoutRouter({ db, provider }))
  Works for guests (bag cookie + order token) and signed-in users. `provider` is the
  payment provider, or null when payments are off.
   - POST /orders                       place the order (simulation: pays now; PayPal: returns a pending order)
   - POST /orders/:orderNumber/capture  the customer approved in PayPal: take the money
   - POST /orders/:orderNumber/cancel   the customer backed out: release everything
*/
export function createCheckoutRouter({ db, provider, limits = {} }) {
  const router = Router();

  const cartIdOf = (req) =>
    findCartId(
      db,
      req.user
        ? { userId: req.user.id }
        : { guestToken: parseCookies(req.headers.cookie)[CART_COOKIE] },
    );

  const whoOf = (req) => ({
    userId: req.user?.id,
    token: parse(paymentBody, req.body ?? {}).token,
  });

  router.get('/options', (req, res) => {
    res.json(checkoutOptions(db, cartIdOf(req), provider));
  });

  router.post(
    '/orders',
    limiter(limits.orders ?? 20, 15 * 60_000),
    async (req, res) => {
      const input = parse(placeOrderBody, req.body);
      const result = await placeOrder(db, provider, {
        cartId: cartIdOf(req),
        userId: req.user?.id ?? null,
        input,
      });
      res.status(201).json(result);
    },
  );

  router.post(
    '/orders/:orderNumber/capture',
    limiter(limits.capture ?? 30, 15 * 60_000),
    async (req, res) => {
      const { orderNumber } = parse(orderParam, req.params);
      const result = await capturePayment(db, provider, {
        orderNumber,
        who: whoOf(req),
        cartId: cartIdOf(req),
      });
      res.json(result);
    },
  );

  router.post(
    '/orders/:orderNumber/cancel',
    limiter(limits.capture ?? 30, 15 * 60_000),
    (req, res) => {
      const { orderNumber } = parse(orderParam, req.params);
      cancelPayment(db, {
        orderNumber,
        who: whoOf(req),
        cartId: cartIdOf(req),
      });
      res.status(204).end();
    },
  );

  return router;
}
