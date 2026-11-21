import express from 'express';
import helmet from 'helmet';

import config from './config.js';
import db from './db/index.js';
import healthRouter from './routes/health.js';
import catalogRouter from './routes/catalog.js';
import { createAuthRouter } from './routes/auth.js';
import { createAccountRouter } from './routes/account.js';
import { createCartRouter } from './routes/cart.js';
import { createAuth } from './middleware/auth.js';
import { csrfGuard } from './middleware/csrf.js';
import { notFound, errorHandler } from './middleware/errors.js';

// Personal data must never be stored by a browser cache or a shared proxy.
const noStore = (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
};

export function createApp() {
  const app = express();
  const auth = createAuth(db);

  // Security headers (X-Content-Type-Options, frame protection, and more).
  // We revisit the Content-Security-Policy in Phase 7, when Express also
  // serves the built React app.
  app.use(helmet());

  // Parse JSON bodies, and refuse anything over 100 KB.
  app.use(express.json({ limit: '100kb' }));

  // Every request that changes something needs our custom header (CSRF defense),
  // then the session cookie is turned into req.user (or null).
  app.use(csrfGuard);
  app.use(auth.loadUser);

  app.use(['/api/auth', '/api/account', '/api/cart'], noStore);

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
  app.use('/api', catalogRouter);

  // Development only: lets us test the error handler. It does not exist in production.
  if (!config.isProduction) {
    app.get('/api/_dev/crash', () => {
      throw new Error('Simulated crash');
    });
  }

  // Order matters: unknown /api routes, then the error handler last.
  app.use('/api', notFound);
  app.use(errorHandler);

  return app;
}
