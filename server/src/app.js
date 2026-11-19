import express from 'express';
import helmet from 'helmet';

import config from './config.js';
import healthRouter from './routes/health.js';
import catalogRouter from './routes/catalog.js';
import { notFound, errorHandler } from './middleware/errors.js';

export function createApp() {
  const app = express();

  // Security headers (X-Content-Type-Options, frame protection, and more).
  // We revisit the Content-Security-Policy in Phase 7, when Express also
  // serves the built React app.
  app.use(helmet());

  // Parse JSON bodies, and refuse anything over 100 KB.
  app.use(express.json({ limit: '100kb' }));

  app.use('/api/health', healthRouter);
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
