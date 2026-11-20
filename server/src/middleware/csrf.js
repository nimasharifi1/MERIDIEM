import { HttpError } from '../utils/httpError.js';

/*
  CSRF defense for a cookie-based session, on top of SameSite=Lax:
   1. Every request that changes something must carry a custom header.
      A cross-site form cannot add one, and a cross-site script cannot
      without CORS permission (which this server never grants).
   2. If the browser sends an Origin, its host must be ours.
      Requests with no Origin (curl, scripts) still need the header.
*/
export const CSRF_HEADER = 'x-requested-with';
export const CSRF_VALUE = 'meridiem';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function sameHost(origin, host) {
  try {
    return new URL(origin).host === host;
  } catch {
    return false; // includes the literal Origin "null"
  }
}

export function csrfGuard(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();

  const { origin, host } = req.headers;
  if (
    req.headers[CSRF_HEADER] !== CSRF_VALUE ||
    (origin && !sameHost(origin, host))
  ) {
    return next(
      new HttpError(
        403,
        'csrf_rejected',
        'Request blocked for your protection. Reload the page and try again.',
      ),
    );
  }
  next();
}
