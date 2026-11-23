import rateLimit from 'express-rate-limit';
import { HttpError } from '../utils/httpError.js';

// Per-IP, in memory: a restart resets the counters.
// Behind a proxy, set TRUST_PROXY so req.ip is the visitor's address, not the proxy's.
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
