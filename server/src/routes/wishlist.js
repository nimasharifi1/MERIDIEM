import { Router } from 'express';

import { parse } from '../utils/validate.js';
import { idParam } from '../schemas/account.js';
import {
  addToWishlist,
  removeFromWishlist,
  wishlistIds,
  wishlistProducts,
} from '../services/wishlist.js';

/*
  Mounted in app.js as:  app.use('/api/wishlist', auth.requireAuth, createWishlistRouter({ db }))
  so every route already has req.user, and acts only on that user's own list.
  Changes answer 204 (no body); the frontend already knows what it asked for.
*/
export function createWishlistRouter({ db }) {
  const router = Router();

  router.get('/', (req, res) => {
    res.json({ ids: wishlistIds(db, req.user.id) });
  });

  router.get('/products', (req, res) => {
    res.json({ items: wishlistProducts(db, req.user.id) });
  });

  router.put('/:id', (req, res) => {
    const { id } = parse(idParam, req.params);
    addToWishlist(db, req.user.id, id);
    res.status(204).end();
  });

  router.delete('/:id', (req, res) => {
    const { id } = parse(idParam, req.params);
    removeFromWishlist(db, req.user.id, id);
    res.status(204).end();
  });

  return router;
}
