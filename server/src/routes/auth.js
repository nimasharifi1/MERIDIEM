import { Router } from 'express';

import { limiter } from '../middleware/rateLimit.js';
import { parse } from '../utils/validate.js';
import { SESSION_COOKIE, parseCookies } from '../utils/cookies.js';
import { loginBody, registerBody } from '../schemas/auth.js';
import { registerUser, authenticate } from '../services/users.js';
import { createSession, deleteSession } from '../services/sessions.js';
import { CART_COOKIE, mergeGuestCart } from '../services/cart.js';

const MINUTE = 60_000;

/*
  POST /register, /login, /logout and GET /me.
  Needs req.user from the loadUser middleware (mounted in app.js).
  `limits` exists so tests can use small numbers.
*/
export function createAuthRouter({ db, secureCookie, limits = {} }) {
  const router = Router();

  const cookieOptions = {
    httpOnly: true,
    sameSite: 'lax',
    secure: secureCookie,
    path: '/',
  };
  const cookiesOf = (req) => parseCookies(req.headers.cookie);
  const tokenOf = (req) => cookiesOf(req)[SESSION_COOKIE];

  // Replaces any session the browser already had, sets the cookie, and moves a
  // guest's bag (if there is one) into the user's own cart.
  function startSession(req, res, user) {
    deleteSession(db, tokenOf(req));
    const { token, expiresAt } = createSession(db, user.id);
    res.cookie(SESSION_COOKIE, token, {
      ...cookieOptions,
      expires: new Date(expiresAt),
    });

    const guestToken = cookiesOf(req)[CART_COOKIE];
    if (guestToken) {
      mergeGuestCart(db, user.id, guestToken);
      res.clearCookie(CART_COOKIE, cookieOptions);
    }
  }

  router.post(
    '/register',
    limiter(limits.register ?? 10, 60 * MINUTE),
    async (req, res) => {
      const user = await registerUser(db, parse(registerBody, req.body));
      startSession(req, res, user);
      res.status(201).json({ user });
    },
  );

  router.post(
    '/login',
    limiter(limits.login ?? 10, 15 * MINUTE),
    async (req, res) => {
      const { email, password } = parse(loginBody, req.body);
      const user = await authenticate(db, email, password);
      startSession(req, res, user);
      res.json({ user });
    },
  );

  router.post('/logout', (req, res) => {
    deleteSession(db, tokenOf(req));
    res.clearCookie(SESSION_COOKIE, cookieOptions);
    res.status(204).end();
  });

  // Signed out is a normal answer (200 with null), not an error, so the
  // frontend can ask on every page load without red noise in the console.
  router.get('/me', (req, res) => {
    res.json({ user: req.user });
  });

  return router;
}
