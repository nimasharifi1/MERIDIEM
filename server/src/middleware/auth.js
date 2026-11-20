import { HttpError } from '../utils/httpError.js';
import { SESSION_COOKIE, parseCookies } from '../utils/cookies.js';
import { getSessionUser } from '../services/sessions.js';

/*
  Usage (wired up in Task 2):
    const { loadUser, requireAuth, requireAdmin } = createAuth(db)
    app.use(loadUser)                                   // on every request
    router.get('/account', requireAuth, handler)        // any signed-in user
    router.use('/admin', requireAdmin)                  // admins only

  loadUser puts req.user = { id, email, name, role } or null.
  The role is checked against the database on every request. Hiding admin links
  in the frontend is only for convenience; this is the real lock.
*/
export function createAuth(db) {
  const unauthenticated = () =>
    new HttpError(401, 'unauthenticated', 'Sign in to continue.');

  return {
    loadUser(req, res, next) {
      req.user = getSessionUser(
        db,
        parseCookies(req.headers.cookie)[SESSION_COOKIE],
      );
      next();
    },

    requireAuth(req, res, next) {
      next(req.user ? undefined : unauthenticated());
    },

    requireAdmin(req, res, next) {
      if (!req.user) return next(unauthenticated());
      if (req.user.role !== 'admin')
        return next(
          new HttpError(403, 'forbidden', 'You do not have access to this.'),
        );
      next();
    },
  };
}
