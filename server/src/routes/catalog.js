import { Router } from 'express';

import db from '../db/index.js';
import { HttpError } from '../utils/httpError.js';
import { parse } from '../utils/validate.js';
import { productQuery } from '../schemas/products.js';
import * as catalog from '../services/catalog.js';

// HTTP only: validate input, call the service, shape the response.
// Express 5 passes errors thrown in handlers to the error middleware by itself.
const router = Router();

router.get('/products', (req, res) => {
  res.json(catalog.listProducts(db, parse(productQuery, req.query)));
});

router.get('/products/:slug', (req, res) => {
  const product = catalog.getProduct(db, req.params.slug);
  if (!product)
    throw new HttpError(
      404,
      'product_not_found',
      'That product does not exist.',
    );
  res.json(product);
});

router.get('/categories', (req, res) => {
  res.json(catalog.listCategories(db));
});

router.get('/collections', (req, res) => {
  res.json(catalog.listCollections(db));
});

router.get('/collections/:slug', (req, res) => {
  const collection = catalog.getCollection(db, req.params.slug);
  if (!collection)
    throw new HttpError(
      404,
      'collection_not_found',
      'That collection does not exist.',
    );
  res.json(collection);
});

router.get('/home', (req, res) => {
  res.json(catalog.getHome(db));
});

export default router;
