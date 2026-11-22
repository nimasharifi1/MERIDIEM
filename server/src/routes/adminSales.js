import { Router } from 'express';

import { parse } from '../utils/validate.js';
import { idParam } from '../schemas/account.js';
import { discountCreate, discountUpdate } from '../schemas/adminDiscounts.js';
import {
  adminCustomerQuery,
  adminOrderQuery,
  orderNumberParam,
  statusBody,
} from '../schemas/adminOrders.js';
import { listCustomers } from '../services/adminCustomers.js';
import {
  createDiscount,
  deleteDiscount,
  listDiscounts,
  updateDiscount,
} from '../services/adminDiscounts.js';
import {
  getOrder,
  listAdminOrders,
  setOrderStatus,
} from '../services/adminOrders.js';

// Mounted inside the admin router (routes/admin.js), so the admin lock already applies.
export function createAdminSalesRouter({ db }) {
  const router = Router();
  const numberOf = (req) => parse(orderNumberParam, req.params).orderNumber;
  const idOf = (req) => parse(idParam, req.params).id;

  router.get('/orders', (req, res) => {
    res.json(listAdminOrders(db, parse(adminOrderQuery, req.query)));
  });

  router.get('/orders/:orderNumber', (req, res) => {
    res.json({ order: getOrder(db, numberOf(req)) });
  });

  router.patch('/orders/:orderNumber', (req, res) => {
    res.json({
      order: setOrderStatus(
        db,
        numberOf(req),
        parse(statusBody, req.body).status,
      ),
    });
  });

  router.get('/customers', (req, res) => {
    res.json(listCustomers(db, parse(adminCustomerQuery, req.query)));
  });

  // shortcut: no pagination. A shop has dozens of codes, not thousands; add it if that changes.
  router.get('/discounts', (req, res) => {
    res.json({ items: listDiscounts(db) });
  });

  router.post('/discounts', (req, res) => {
    res
      .status(201)
      .json({ id: createDiscount(db, parse(discountCreate, req.body)) });
  });

  router.patch('/discounts/:id', (req, res) => {
    updateDiscount(db, idOf(req), parse(discountUpdate, req.body));
    res.status(204).end();
  });

  router.delete('/discounts/:id', (req, res) => {
    deleteDiscount(db, idOf(req));
    res.status(204).end();
  });

  return router;
}
