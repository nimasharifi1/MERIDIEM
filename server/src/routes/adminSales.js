import { Router } from 'express';

import { parse } from '../utils/validate.js';
import {
  adminCustomerQuery,
  adminOrderQuery,
  orderNumberParam,
  statusBody,
} from '../schemas/adminOrders.js';
import { listCustomers } from '../services/adminCustomers.js';
import {
  getOrder,
  listAdminOrders,
  setOrderStatus,
} from '../services/adminOrders.js';

// Mounted inside the admin router (routes/admin.js), so the admin lock already applies.
export function createAdminSalesRouter({ db }) {
  const router = Router();
  const numberOf = (req) => parse(orderNumberParam, req.params).orderNumber;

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

  return router;
}
