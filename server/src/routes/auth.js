import { Router } from 'express';
import rateLimit from 'express-rate-limit';

import { HttpError } from '../utils/httpError.js';
import { parse } from '../utils/validate.js';
import { SESSION_COOKIE, parseCookies } from '../utils/cookies.js';
import { loginBody, registerBody } from '../schemas/auth.js';
import { registerUser, authenticate } from '../services/users.js';
import { createSession, deleteSession } from '../services/sessions.js';

const MINUTE = 60_000;

/*
  POST /register, /login, /logout and GET /me.
  Needs req.user from the loadUser middleware (mounted in app.js).
  `limits` exists so tests can use small numbers.
*/
export function createAuthRouter({ db, secureCookie, limits = {} }) {
  const router = Router();

  // Per-IP, in memory: a restart resets the counters.
  // shortcut: behind a proxy this needs `trust proxy`, set up in Phase 7.
  const limiter = (limit, windowMs) =>
    rateLimit({
      windowMs,
      limit,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      handler: (req, res, next) =>
        next(
          new HttpError(
            429,
            'rate_limited',
            'Too many attempts. Please wait a few minutes and try again.',
          ),
        ),
    });

  const cookieOptions = {
    httpOnly: true,
    sameSite: 'lax',
    secure: secureCookie,
    path: '/',
  };
  const tokenOf = (req) => parseCookies(req.headers.cookie)[SESSION_COOKIE];

  // Replaces any session the browser already had, then sets the cookie.
  function startSession(req, res, user) {
    deleteSession(db, tokenOf(req));
    const { token, expiresAt } = createSession(db, user.id);
    res.cookie(SESSION_COOKIE, token, {
      ...cookieOptions,
      expires: new Date(expiresAt),
    });
  }

  // Nothing here may be cached: it is personal data.
  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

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
