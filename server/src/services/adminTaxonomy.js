import { HttpError } from '../utils/httpError.js';
import { slugify } from './adminProducts.js';

/*
  Categories, collections and colors are small lists with the same needs, so one set of
  functions serves all three. The table and column names below are fixed here: input only
  chooses WHICH kind, and the values go in as parameters, never into the SQL text.
*/
const KINDS = {
  categories: {
    table: 'categories',
    label: 'Category',
    columns: {
      department: 'department',
      name: 'name',
      slug: 'slug',
      sortOrder: 'sort_order',
    },
  },
  collections: {
    table: 'collections',
    label: 'Collection',
    columns: {
      name: 'name',
      slug: 'slug',
      tagline: 'tagline',
      description: 'description',
      imageUrl: 'image_url',
      sortOrder: 'sort_order',
    },
  },
  colors: {
    table: 'colors',
    label: 'Color',
    columns: { name: 'name', hex: 'hex' },
  },
};

function guard(fn, label) {
  try {
    return fn();
  } catch (error) {
    switch (error.code) {
      case 'SQLITE_CONSTRAINT_UNIQUE':
        throw new HttpError(
          409,
          'conflict',
          `That name or slug is already in use.`,
        );
      case 'SQLITE_CONSTRAINT_CHECK':
        throw new HttpError(
          422,
          'invalid_value',
          'A value breaks a rule, for example a color must look like #1A1816.',
        );
      case 'SQLITE_CONSTRAINT_FOREIGNKEY':
        throw new HttpError(
          409,
          'in_use',
          `${label} is still used by products. Move or remove them first.`,
        );
      default:
        throw error;
    }
  }
}

// Everything the Catalog page shows, with how many products or variants use each entry.
export function taxonomy(db) {
  return {
    categories: db
      .prepare(
        `SELECT c.id, c.department, c.name, c.slug, c.sort_order AS sortOrder,
                (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) AS productCount
         FROM categories c ORDER BY c.department, c.sort_order, c.id`,
      )
      .all(),
    collections: db
      .prepare(
        `SELECT c.id, c.slug, c.name, c.tagline, c.description, c.image_url AS imageUrl, c.sort_order AS sortOrder,
                (SELECT COUNT(*) FROM products p WHERE p.collection_id = c.id) AS productCount
         FROM collections c ORDER BY c.sort_order, c.id`,
      )
      .all(),
    colors: db
      .prepare(
        `SELECT c.id, c.name, c.hex,
                (SELECT COUNT(*) FROM product_variants v WHERE v.color_id = c.id) AS variantCount
         FROM colors c ORDER BY c.id`,
      )
      .all(),
  };
}

export function createItem(db, kind, input) {
  const { table, label, columns } = KINDS[kind];
  const data = { ...input };

  if ('slug' in columns && !data.slug) {
    data.slug = slugify(data.name ?? '');
    if (!data.slug)
      throw new HttpError(422, 'validation_failed', 'Give it a slug.', {
        slug: 'A slug is required.',
      });
  }

  const entries = Object.entries(data).filter(
    ([key, value]) => key in columns && value !== undefined,
  );
  const sql = `INSERT INTO ${table} (${entries.map(([key]) => columns[key]).join(', ')}) VALUES (${entries.map(() => '?').join(', ')})`;
  return guard(
    () =>
      Number(
        db.prepare(sql).run(...entries.map(([, value]) => value))
          .lastInsertRowid,
      ),
    label,
  );
}

export function updateItem(db, kind, id, patch) {
  const { table, label, columns } = KINDS[kind];
  const current = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(id);
  if (!current) throw new HttpError(404, 'not_found', `${label} not found.`);

  // Changing a category's department would leave its products in the wrong department.
  if (
    kind === 'categories' &&
    patch.department !== undefined &&
    patch.department !== current.department
  ) {
    const { n } = db
      .prepare('SELECT COUNT(*) AS n FROM products WHERE category_id = ?')
      .get(id);
    if (n > 0) {
      throw new HttpError(
        409,
        'in_use',
        'This category has products, so its department cannot change. Move the products first.',
        {
          department: 'Used by products.',
        },
      );
    }
  }

  const entries = Object.entries(patch).filter(
    ([key, value]) => key in columns && value !== undefined,
  );
  if (entries.length === 0) return;
  const sql = `UPDATE ${table} SET ${entries.map(([key]) => `${columns[key]} = ?`).join(', ')} WHERE id = ?`;
  guard(
    () => db.prepare(sql).run(...entries.map(([, value]) => value), id),
    label,
  );
}

// A category or color that products still use is refused by the database (409). Deleting a collection unlinks its products.
export function deleteItem(db, kind, id) {
  const { table, label } = KINDS[kind];
  guard(() => {
    if (db.prepare(`DELETE FROM ${table} WHERE id = ?`).run(id).changes === 0) {
      throw new HttpError(404, 'not_found', `${label} not found.`);
    }
  }, label);
}
