import express, { Router } from 'express';

import { createAdminInboxRouter } from './adminInbox.js';
import { HttpError } from '../utils/httpError.js';
import { parse } from '../utils/validate.js';
import { idParam } from '../schemas/account.js';
import { adminProductQuery } from '../schemas/adminList.js';
import { createAdminSalesRouter } from './adminSales.js';
import {
  imageInput,
  productCreate,
  productUpdate,
  stockInput,
  variantInput,
} from '../schemas/adminProducts.js';
import {
  categoryCreate,
  categoryUpdate,
  collectionCreate,
  collectionUpdate,
  colorCreate,
  colorUpdate,
} from '../schemas/adminTaxonomy.js';
import { getProduct, listProducts, lookups } from '../services/adminCatalog.js';
import {
  addImage,
  addVariant,
  createProduct,
  deleteImage,
  deleteProduct,
  deleteVariant,
  setStock,
  updateProduct,
} from '../services/adminProducts.js';
import { dashboardStats } from '../services/adminStats.js';
import {
  createItem,
  deleteItem,
  taxonomy,
  updateItem,
} from '../services/adminTaxonomy.js';
import {
  MAX_UPLOAD_BYTES,
  UPLOAD_DIR,
  saveImage,
} from '../services/uploads.js';

const TAXONOMY = {
  categories: [categoryCreate, categoryUpdate],
  collections: [collectionCreate, collectionUpdate],
  colors: [colorCreate, colorUpdate],
};

/*
  Mounted in app.js as:  app.use('/api/admin', auth.requireAdmin, createAdminRouter({ db }))
  so EVERY route in here is already admin-only (401 signed out, 403 for a customer).
  The orders, customers and discount routes are added in the next tasks.
*/
export function createAdminRouter({ db, uploadDir = UPLOAD_DIR }) {
  const router = Router();
  const idOf = (req) => parse(idParam, req.params).id;
  router.use(createAdminSalesRouter({ db }));
  router.use(createAdminInboxRouter({ db }));

  /* ---------- reads ---------- */

  router.get('/stats', (req, res) => {
    res.json(dashboardStats(db));
  });

  router.get('/lookups', (req, res) => {
    res.json(lookups(db));
  });

  router.get('/taxonomy', (req, res) => {
    res.json(taxonomy(db));
  });

  router.get('/products', (req, res) => {
    res.json(listProducts(db, parse(adminProductQuery, req.query)));
  });

  router.get('/products/:id', (req, res) => {
    res.json({ product: getProduct(db, idOf(req)) });
  });

  /* ---------- products ---------- */

  router.post('/products', (req, res) => {
    const { id } = createProduct(db, parse(productCreate, req.body));
    res.status(201).json({ product: getProduct(db, id) });
  });

  router.patch('/products/:id', (req, res) => {
    const id = idOf(req);
    updateProduct(db, id, parse(productUpdate, req.body));
    res.json({ product: getProduct(db, id) });
  });

  router.delete('/products/:id', (req, res) => {
    deleteProduct(db, idOf(req));
    res.status(204).end();
  });

  /* ---------- variants and stock ---------- */

  router.post('/products/:id/variants', (req, res) => {
    const id = addVariant(db, idOf(req), parse(variantInput, req.body));
    res.status(201).json({ id });
  });

  router.patch('/variants/:id', (req, res) => {
    setStock(db, idOf(req), parse(stockInput, req.body).stock);
    res.status(204).end();
  });

  router.delete('/variants/:id', (req, res) => {
    deleteVariant(db, idOf(req));
    res.status(204).end();
  });

  /* ---------- images ---------- */

  // The file is the raw request body (the browser sends it as-is). Only these Content-Types are
  // read at all; the file's real type is then checked from its bytes in saveImage().
  router.post(
    '/uploads',
    express.raw({
      type: ['image/jpeg', 'image/png', 'image/webp'],
      limit: MAX_UPLOAD_BYTES,
    }),
    (req, res) => {
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        throw new HttpError(
          415,
          'unsupported_type',
          'Upload a JPEG, PNG or WebP image.',
        );
      }
      res.status(201).json({ url: saveImage(req.body, uploadDir) });
    },
  );

  router.post('/products/:id/images', (req, res) => {
    const id = addImage(db, idOf(req), parse(imageInput, req.body));
    res.status(201).json({ id });
  });

  router.delete('/images/:id', (req, res) => {
    deleteImage(db, idOf(req));
    res.status(204).end();
  });

  /* ---------- categories, collections, colors ---------- */

  for (const [kind, [create, update]] of Object.entries(TAXONOMY)) {
    router.post(`/${kind}`, (req, res) => {
      res
        .status(201)
        .json({ id: createItem(db, kind, parse(create, req.body)) });
    });
    router.patch(`/${kind}/:id`, (req, res) => {
      updateItem(db, kind, idOf(req), parse(update, req.body));
      res.status(204).end();
    });
    router.delete(`/${kind}/:id`, (req, res) => {
      deleteItem(db, kind, idOf(req));
      res.status(204).end();
    });
  }

  return router;
}
