import { Router } from 'express';

import { parse } from '../utils/validate.js';
import { parseCookies } from '../utils/cookies.js';
import {
  addBody,
  discountBody,
  quantityBody,
  variantParam,
} from '../schemas/cart.js';
import {
  CART_COOKIE,
  CART_DAYS,
  addItem,
  applyDiscount,
  createCart,
  findCartId,
  newGuestToken,
  readCart,
  removeDiscount,
  removeItem,
  setQuantity,
} from '../services/cart.js';

/*
  Mounted in app.js as  app.use('/api/cart', createCartRouter({ db, secureCookie }))
  Works for guests (cookie) and signed-in users (req.user from loadUser).
  Every route answers with the full priced cart, so the drawer can redraw at once.
*/
export function createCartRouter({ db, secureCookie }) {
  const router = Router();
  const cookieOptions = {
    httpOnly: true,
    sameSite: 'lax',
    secure: secureCookie,
    path: '/',
  };

  const ownerOf = (req) =>
    req.user
      ? { userId: req.user.id }
      : { guestToken: parseCookies(req.headers.cookie)[CART_COOKIE] };
  const cartIdOf = (req) => findCartId(db, ownerOf(req));
  const send = (res, cartId) => res.json(readCart(db, cartId));

  // The cart (and a guest's cookie) is created by the first "add", not by looking.
  function cartIdForAdd(req, res) {
    const owner = ownerOf(req);
    const existing = findCartId(db, owner);
    if (existing) return existing;

    if (!owner.userId) {
      // Always a token we generated: a cookie value chosen by the client is never trusted.
      owner.guestToken = newGuestToken();
      res.cookie(CART_COOKIE, owner.guestToken, {
        ...cookieOptions,
        maxAge: CART_DAYS * 86_400_000,
      });
    }
    return createCart(db, owner);
  }

  router.get('/', (req, res) => send(res, cartIdOf(req)));

  router.post('/items', (req, res) => {
    const { variantId, quantity } = parse(addBody, req.body);
    const cartId = cartIdForAdd(req, res);
    addItem(db, cartId, variantId, quantity);
    send(res, cartId);
  });

  router.patch('/items/:variantId', (req, res) => {
    const { variantId } = parse(variantParam, req.params);
    const { quantity } = parse(quantityBody, req.body);
    const cartId = cartIdOf(req);
    setQuantity(db, cartId, variantId, quantity);
    send(res, cartId);
  });

  router.delete('/items/:variantId', (req, res) => {
    const { variantId } = parse(variantParam, req.params);
    const cartId = cartIdOf(req);
    removeItem(db, cartId, variantId);
    send(res, cartId);
  });

  router.put('/discount', (req, res) => {
    const { code } = parse(discountBody, req.body);
    const cartId = cartIdOf(req);
    applyDiscount(db, cartId, code);
    send(res, cartId);
  });

  router.delete('/discount', (req, res) => {
    const cartId = cartIdOf(req);
    removeDiscount(db, cartId);
    send(res, cartId);
  });

  return router;
}
