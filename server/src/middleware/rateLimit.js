import rateLimit from 'express-rate-limit';
import { HttpError } from '../utils/httpError.js';

// Per-IP, in memory: a restart resets the counters.
// shortcut: behind a proxy this needs `trust proxy`, set up in Phase 7.
export const limiter = (limit, windowMs) =>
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
