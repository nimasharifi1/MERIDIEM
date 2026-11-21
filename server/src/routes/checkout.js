import { Router } from 'express';

import { limiter } from '../middleware/rateLimit.js';
import { parse } from '../utils/validate.js';
import { parseCookies } from '../utils/cookies.js';
import { placeOrderBody } from '../schemas/checkout.js';
import { CART_COOKIE, findCartId } from '../services/cart.js';
import { checkoutOptions, placeOrder } from '../services/checkout.js';

/*
  Mounted in app.js as  app.use('/api/checkout', createCheckoutRouter({ db, provider }))
  Works for guests (bag cookie) and signed-in users. `provider` is the payment
  provider, or null when payments are off (production, until a real one exists).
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

  router.get('/options', (req, res) => {
    res.json(checkoutOptions(db, cartIdOf(req), provider));
  });

  router.post(
    '/orders',
    limiter(limits.orders ?? 20, 15 * 60_000),
    async (req, res) => {
      const input = parse(placeOrderBody, req.body);
      const { order, accessToken } = await placeOrder(db, provider, {
        cartId: cartIdOf(req),
        userId: req.user?.id ?? null,
        input,
      });
      res.status(201).json({ order, accessToken });
    },
  );

  return router;
}
