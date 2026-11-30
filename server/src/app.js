import path from 'node:path';
import express from 'express';
import helmet from 'helmet';

import config from './config.js';
import db from './db/index.js';
import healthRouter from './routes/health.js';
import catalogRouter from './routes/catalog.js';
import { createAuthRouter } from './routes/auth.js';
import { createAccountRouter } from './routes/account.js';
import { createCartRouter } from './routes/cart.js';
import { createWishlistRouter } from './routes/wishlist.js';
import { createCheckoutRouter } from './routes/checkout.js';
import { createOrdersRouter } from './routes/orders.js';
import { createPublicRouter } from './routes/public.js';
import { createAdminRouter } from './routes/admin.js';
import { createAuth } from './middleware/auth.js';
import { csrfGuardFor } from './middleware/csrf.js';
import { notFound, errorHandler } from './middleware/errors.js';
import { choosePayments } from './services/payments/index.js';
import { uploadsStatic } from './services/uploads.js';

// Personal data must never be stored by a browser cache or a shared proxy.
const noStore = (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
};

export function createApp({ payments = choosePayments(config) } = {}) {
  const app = express();
  const auth = createAuth(db);

  // Behind a host's proxy, req.ip would be the proxy's address and every
  // visitor would share one rate-limit bucket. 0 (the default) trusts no proxy.
  app.set('trust proxy', config.trustProxy);

  // Security headers. Helmet's default Content-Security-Policy fits this app:
  // scripts, fonts and images only from our own origin (plus data: images),
  // inline styles allowed for the colour swatches. Loosen it only if the
  // browser console names a blocked directive.
  // Allow PayPal's button script, its window and its requests, but only when PayPal is the provider.
  const PAYPAL = ['https://*.paypal.com', 'https://*.paypalobjects.com'];
  app.use(
    helmet(
      payments?.name === 'paypal'
        ? {
            contentSecurityPolicy: {
              directives: {
                'script-src': ["'self'", ...PAYPAL],
                'frame-src': ["'self'", ...PAYPAL],
                'connect-src': ["'self'", ...PAYPAL],
                'img-src': ["'self'", 'data:', ...PAYPAL],
              },
            },
          }
        : undefined,
    ),
  );

  // Product photos uploaded from the admin. Public on purpose: they are shop images.
  app.use('/uploads', uploadsStatic());

  // Parse JSON bodies, and refuse anything over 100 KB.
  app.use(express.json({ limit: '100kb' }));

  // Every request that changes something needs our custom header (CSRF defense),
  // then the session cookie is turned into req.user (or null).
  app.use(csrfGuardFor(config.allowedOrigins));
  app.use(auth.loadUser);

  app.use(
    [
      '/api/auth',
      '/api/account',
      '/api/cart',
      '/api/wishlist',
      '/api/checkout',
      '/api/orders',
      '/api/admin',
    ],
    noStore,
  );

  app.use('/api/health', healthRouter);
  app.use(
    '/api/auth',
    createAuthRouter({ db, secureCookie: config.isProduction }),
  );
  app.use('/api/account', auth.requireAuth, createAccountRouter({ db }));
  app.use(
    '/api/cart',
    createCartRouter({ db, secureCookie: config.isProduction }),
  );
  app.use('/api/wishlist', auth.requireAuth, createWishlistRouter({ db }));
  app.use('/api/checkout', createCheckoutRouter({ db, provider: payments }));
  app.use(
    '/api/orders',
    createOrdersRouter({ db, requireAuth: auth.requireAuth }),
  );
  // The lock for everything admin: the role is checked against the database on every request.
  app.use('/api/admin', auth.requireAdmin, createAdminRouter({ db }));
  app.use('/api', createPublicRouter({ db }));
  app.use('/api', catalogRouter);

  // Order matters: unknown /api routes first.
  app.use('/api', notFound);

  // Production: Express also serves the built storefront. Any path that is not
  // /api, /uploads or a file (no dot) gets index.html, so refreshing /shop or
  // /admin works and React Router takes over.
  // shortcut: no check that client/dist exists; run `npm run build` before starting.
  if (config.isProduction) {
    app.use(express.static(config.clientDist, { index: false, maxAge: '1h' }));
    app.get(/^\/(?!api\/|uploads\/)[^.]*$/, (req, res) => {
      res.sendFile(path.join(config.clientDist, 'index.html'));
    });
  }

  app.use(errorHandler);

  return app;
}
