import { Router } from 'express';

import { parse } from '../utils/validate.js';
import { idParam } from '../schemas/account.js';
import { adminProductQuery } from '../schemas/adminList.js';
import { getProduct, listProducts, lookups } from '../services/adminCatalog.js';
import { dashboardStats } from '../services/adminStats.js';

/*
  Mounted in app.js as:  app.use('/api/admin', auth.requireAdmin, createAdminRouter({ db }))
  so EVERY route in here is already admin-only (401 signed out, 403 for a customer).
  The write routes (create, edit, delete, images, orders, discounts) are added to
  this router in the next tasks; they inherit the same lock.
*/
export function createAdminRouter({ db }) {
  const router = Router();

  router.get('/stats', (req, res) => {
    res.json(dashboardStats(db));
  });

  router.get('/lookups', (req, res) => {
    res.json(lookups(db));
  });

  router.get('/products', (req, res) => {
    res.json(listProducts(db, parse(adminProductQuery, req.query)));
  });

  router.get('/products/:id', (req, res) => {
    const { id } = parse(idParam, req.params);
    res.json({ product: getProduct(db, id) });
  });

  return router;
}
