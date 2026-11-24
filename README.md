# Meridiem

A minimal fashion e-commerce store, built from scratch as a full-stack portfolio project. Meridiem is a fictional brand: nothing is for sale, and checkout uses a clearly labelled payment simulation.

**Live demo:** _add your Render address here_ (the first load after a quiet period can take about a minute)

## What it is

A complete store for men's and women's clothing: editorial storefront, product pages with variants and stock, bag and wishlist, checkout with delivery methods and discount codes, customer accounts with order history, and a separate admin dashboard (products, catalog, images, inventory, orders and their statuses, customers, discount codes, inbox). The admin is not public in the demo.

## Highlights

- **Design system first.** One set of tokens (palette, type scale, spacing, motion), no gradients or shadows, checked for WCAG AA contrast. Mobile layouts are designed separately, not shrunk.
- **Server is the authority.** Prices, shipping, discounts and stock are calculated on the server; the browser never sends a price. Money is stored as integer cents.
- **Safe checkout.** Stock is reserved in one database transaction, a double-clicked button cannot create two orders, and a failed payment gives stock, bag and discount use back.
- **Real security basics.** Scrypt password hashing, random session tokens (only their hash is stored), HTTP-only cookies, a CSRF header guard, per-IP rate limits, a Content-Security-Policy, and an admin area locked on the server by checking the role in the database on every request.
- **Payment provider behind an interface.** Order processing is separate from payment. A simulated provider runs the demo; a PayPal provider exists behind the same interface but was never tested against real PayPal and is switched off.
- **Accessible.** Keyboard-reachable dialogs with focus traps, skip link, reduced-motion support.
- **Tested server.** Business logic (checkout, orders, discounts, admin rules) runs against in-memory SQLite in `node --test`.

## Stack

React, Vite, Tailwind CSS v4, React Router, Lucide on the client. Node, Express 5, SQLite (better-sqlite3) and zod on the server. No other UI or state libraries.

## Screenshots

Add images to `docs/screenshots/` and link them here: home, product page, bag drawer, checkout, mobile menu, admin dashboard.

## Run it locally

Requires Node 20.6 or newer.

```powershell
npm --prefix client install
npm --prefix server install
copy .env.example .env        # then edit .env
npm --prefix server run migrate
npm --prefix server run admin:create
npm run dev:server            # API on http://localhost:3001
npm run dev                   # storefront on http://localhost:5173
```

Tests: `npm --prefix server test`. Lint: `npm --prefix client run lint`.

## Configuration (`.env`, never committed)

| Variable                        | Meaning                                                              |
| ------------------------------- | -------------------------------------------------------------------- |
| `NODE_ENV`                      | `development` (default) or `production`                              |
| `PORT`                          | API port, default 3001                                               |
| `TRUST_PROXY`                   | Reverse proxies in front of the server (0 locally, 1 on most hosts)  |
| `DATABASE_PATH`                 | SQLite file, default `server/data/meridiem.db`                       |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Used only by `admin:create`                                          |
| `ALLOW_PAYMENT_SIMULATION`      | `true` keeps the labelled payment simulation on in production        |
| `SEED_DEMO_DATA`                | `true` loads the sample catalog on every start (for throwaway disks) |

## Deploy (demo)

Build: `npm --prefix client install --include=dev && npm --prefix client run build && npm --prefix server install`. Start: `npm --prefix server start`. Set `NODE_ENV=production`, `ALLOW_PAYMENT_SIMULATION=true`, `SEED_DEMO_DATA=true`, `TRUST_PROXY=1`, `DATABASE_PATH=/tmp/meridiem.db`. The database resets on every restart.

## Limits (by design for a demo)

- No real payments, emails, shipping or refunds. Orders and messages are only stored.
- Rate limits are per IP and in memory.
- Sample pages (Shipping, Returns, FAQ) show how a real store would read.
- The privacy and terms pages describe the demo, not a real business.
