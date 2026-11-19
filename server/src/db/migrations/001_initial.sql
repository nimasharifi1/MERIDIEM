-- Meridiem initial schema.
--
-- Conventions:
--   * Money is stored as INTEGER cents, never as a decimal.
--   * Timestamps are ISO-8601 UTC text, e.g. 2026-11-19T13:49:46.123Z
--   * Booleans are INTEGER 0 or 1.
--   * Foreign keys are enforced because every connection sets foreign_keys = ON.

-- ---------------------------------------------------------------
-- Customers and sessions
-- ---------------------------------------------------------------

CREATE TABLE users (
  id            INTEGER PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  name          TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- The browser holds a random token; only its SHA-256 hash is stored here,
-- so a leaked database cannot be used to take over live sessions.
CREATE TABLE sessions (
  id         INTEGER PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  user_id    INTEGER REFERENCES users (id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE addresses (
  id          INTEGER PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  label       TEXT NOT NULL DEFAULT '',
  full_name   TEXT NOT NULL,
  line1       TEXT NOT NULL,
  line2       TEXT NOT NULL DEFAULT '',
  city        TEXT NOT NULL,
  region      TEXT NOT NULL DEFAULT '',
  postal_code TEXT NOT NULL,
  country     TEXT NOT NULL,
  phone       TEXT NOT NULL DEFAULT '',
  is_default  INTEGER NOT NULL DEFAULT 0 CHECK (is_default IN (0, 1))
);

-- ---------------------------------------------------------------
-- Catalog
-- ---------------------------------------------------------------

CREATE TABLE categories (
  id         INTEGER PRIMARY KEY,
  department TEXT NOT NULL CHECK (department IN ('women', 'men')),
  name       TEXT NOT NULL,
  slug       TEXT NOT NULL UNIQUE,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE collections (
  id         INTEGER PRIMARY KEY,
  slug       TEXT NOT NULL UNIQUE,
  name       TEXT NOT NULL,
  tagline    TEXT NOT NULL DEFAULT '',
  image_url  TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE products (
  id               INTEGER PRIMARY KEY,
  slug             TEXT NOT NULL UNIQUE,
  name             TEXT NOT NULL,
  description      TEXT NOT NULL DEFAULT '',
  department       TEXT NOT NULL CHECK (department IN ('women', 'men')),
  category_id      INTEGER NOT NULL REFERENCES categories (id),
  collection_id    INTEGER REFERENCES collections (id) ON DELETE SET NULL,
  price_cents      INTEGER NOT NULL CHECK (price_cents >= 0),
  compare_at_cents INTEGER CHECK (compare_at_cents IS NULL OR compare_at_cents > price_cents),
  material         TEXT NOT NULL DEFAULT '',
  care             TEXT NOT NULL DEFAULT '',
  fit_notes        TEXT NOT NULL DEFAULT '',
  size_guide       TEXT NOT NULL DEFAULT 'tops' CHECK (size_guide IN ('tops', 'bottoms', 'one_size')),
  is_new           INTEGER NOT NULL DEFAULT 0 CHECK (is_new IN (0, 1)),
  is_featured      INTEGER NOT NULL DEFAULT 0 CHECK (is_featured IN (0, 1)),
  is_active        INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE colors (
  id   INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  hex  TEXT NOT NULL CHECK (hex GLOB '#[0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f]')
);

-- One row per size x color. Stock belongs to the variant, not the product.
CREATE TABLE product_variants (
  id         INTEGER PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  color_id   INTEGER NOT NULL REFERENCES colors (id),
  size       TEXT NOT NULL,
  sku        TEXT NOT NULL UNIQUE,
  stock      INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  UNIQUE (product_id, color_id, size)
);

CREATE TABLE product_images (
  id         INTEGER PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  color_id   INTEGER REFERENCES colors (id) ON DELETE SET NULL,
  url        TEXT NOT NULL,
  alt        TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- ---------------------------------------------------------------
-- Cart and wishlist
-- ---------------------------------------------------------------

-- A cart belongs to a logged-in user OR to a guest (random token in a cookie).
CREATE TABLE carts (
  id             INTEGER PRIMARY KEY,
  user_id        INTEGER UNIQUE REFERENCES users (id) ON DELETE CASCADE,
  guest_token    TEXT UNIQUE,
  discount_code  TEXT,
  updated_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (user_id IS NOT NULL OR guest_token IS NOT NULL)
);

CREATE TABLE cart_items (
  id         INTEGER PRIMARY KEY,
  cart_id    INTEGER NOT NULL REFERENCES carts (id) ON DELETE CASCADE,
  variant_id INTEGER NOT NULL REFERENCES product_variants (id) ON DELETE CASCADE,
  quantity   INTEGER NOT NULL CHECK (quantity >= 1),
  UNIQUE (cart_id, variant_id)
);

CREATE TABLE wishlist_items (
  user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (user_id, product_id)
);

-- ---------------------------------------------------------------
-- Discounts and delivery
-- ---------------------------------------------------------------

-- type 'percent': value is a whole percentage (1-100).
-- type 'fixed':   value is an amount in cents.
CREATE TABLE discount_codes (
  id                 INTEGER PRIMARY KEY,
  code               TEXT NOT NULL UNIQUE COLLATE NOCASE,
  type               TEXT NOT NULL CHECK (type IN ('percent', 'fixed')),
  value              INTEGER NOT NULL CHECK (value > 0),
  min_subtotal_cents INTEGER NOT NULL DEFAULT 0 CHECK (min_subtotal_cents >= 0),
  max_uses           INTEGER CHECK (max_uses IS NULL OR max_uses > 0),
  used_count         INTEGER NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  starts_at          TEXT,
  expires_at         TEXT,
  is_active          INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  CHECK (type <> 'percent' OR value <= 100)
);

CREATE TABLE delivery_methods (
  id              INTEGER PRIMARY KEY,
  name            TEXT NOT NULL,
  price_cents     INTEGER NOT NULL CHECK (price_cents >= 0),
  free_over_cents INTEGER CHECK (free_over_cents IS NULL OR free_over_cents >= 0),
  est_days_min    INTEGER NOT NULL CHECK (est_days_min >= 0),
  est_days_max    INTEGER NOT NULL CHECK (est_days_max >= est_days_min),
  is_active       INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
);

-- ---------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------

CREATE TABLE orders (
  id                   INTEGER PRIMARY KEY,
  order_number         TEXT NOT NULL UNIQUE,
  user_id              INTEGER REFERENCES users (id) ON DELETE SET NULL,
  email                TEXT NOT NULL,
  status               TEXT NOT NULL DEFAULT 'pending'
                       CHECK (status IN ('pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded')),
  payment_status       TEXT NOT NULL DEFAULT 'unpaid'
                       CHECK (payment_status IN ('unpaid', 'paid', 'failed', 'refunded')),
  shipping_address     TEXT NOT NULL,   -- JSON snapshot of the address at order time
  delivery_method_name TEXT NOT NULL,
  subtotal_cents       INTEGER NOT NULL CHECK (subtotal_cents >= 0),
  shipping_cents       INTEGER NOT NULL CHECK (shipping_cents >= 0),
  discount_cents       INTEGER NOT NULL DEFAULT 0 CHECK (discount_cents >= 0),
  total_cents          INTEGER NOT NULL CHECK (total_cents >= 0),
  discount_code        TEXT,
  -- Guests have no account: this hash lets the confirmation page prove ownership.
  access_token_hash    TEXT,
  created_at           TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- A snapshot of what was bought, so later product edits never rewrite history.
CREATE TABLE order_items (
  id               INTEGER PRIMARY KEY,
  order_id         INTEGER NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  variant_id       INTEGER REFERENCES product_variants (id) ON DELETE SET NULL,
  product_name     TEXT NOT NULL,
  sku              TEXT NOT NULL,
  size             TEXT NOT NULL,
  color_name       TEXT NOT NULL,
  unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 0),
  quantity         INTEGER NOT NULL CHECK (quantity >= 1)
);

CREATE TABLE payments (
  id           INTEGER PRIMARY KEY,
  order_id     INTEGER NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  provider     TEXT NOT NULL,
  provider_ref TEXT,
  status       TEXT NOT NULL CHECK (status IN ('pending', 'succeeded', 'failed', 'refunded')),
  amount_cents INTEGER NOT NULL CHECK (amount_cents >= 0),
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- ---------------------------------------------------------------
-- Misc
-- ---------------------------------------------------------------

CREATE TABLE newsletter_subscribers (
  id         INTEGER PRIMARY KEY,
  email      TEXT NOT NULL UNIQUE COLLATE NOCASE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE contact_messages (
  id         INTEGER PRIMARY KEY,
  name       TEXT NOT NULL,
  email      TEXT NOT NULL,
  message    TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- ---------------------------------------------------------------
-- Indexes for the queries we know we will run.
-- (UNIQUE columns already have an index.)
-- ---------------------------------------------------------------

CREATE INDEX idx_sessions_user         ON sessions (user_id);
CREATE INDEX idx_sessions_expires      ON sessions (expires_at);
CREATE INDEX idx_addresses_user        ON addresses (user_id);
CREATE INDEX idx_products_department   ON products (department, is_active);
CREATE INDEX idx_products_category     ON products (category_id);
CREATE INDEX idx_products_collection   ON products (collection_id);
CREATE INDEX idx_variants_product      ON product_variants (product_id);
CREATE INDEX idx_variants_color        ON product_variants (color_id);
CREATE INDEX idx_images_product        ON product_images (product_id, sort_order);
CREATE INDEX idx_cart_items_cart       ON cart_items (cart_id);
CREATE INDEX idx_orders_user           ON orders (user_id);
CREATE INDEX idx_orders_created        ON orders (created_at);
CREATE INDEX idx_order_items_order     ON order_items (order_id);
CREATE INDEX idx_payments_order        ON payments (order_id);