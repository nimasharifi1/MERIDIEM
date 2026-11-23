# Meridiem

A minimal fashion e-commerce store (men's and women's clothing). React + Vite + Tailwind on the client, Express + SQLite on the server.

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

| Variable                        | Meaning                                                                                                                  |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `NODE_ENV`                      | `development` (default) or `production`                                                                                  |
| `PORT`                          | API port, default 3001                                                                                                   |
| `TRUST_PROXY`                   | Number of reverse proxies in front of the server (0 locally, usually 1 on a host). Wrong values break per-IP rate limits |
| `DATABASE_PATH`                 | SQLite file, default `server/data/meridiem.db`                                                                           |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Used only by `admin:create` (password at least 12 characters)                                                            |

## Production

```powershell
npm run build                       # builds client/dist
$env:NODE_ENV = "production"
npm --prefix server run migrate     # applies new migrations
npm --prefix server start           # Express serves the API, uploads and the built storefront
```

- Serve it over HTTPS (session cookies are `Secure` in production).
- Put `server/data/` (database) and `server/uploads/` (product photos) on persistent storage.
- Back up with `npm --prefix server run backup` (writes `server/data/backups/`). Copy backups off the machine.

## Known limits (read before launching)

- **There is no real payment provider.** Production checkout answers "payments unavailable". Development uses a clearly labelled simulation. Selling needs a real provider (for example Stripe) integrated and tested.
- No transactional emails (order confirmation, shipping, password reset) and no newsletter sending.
- Refunds only update records; they do not move money.
- Privacy and Terms pages are drafts and need legal review for your country.
- Rate limits are per IP and in memory (reset on restart).
- Deleted product images leave their files in `server/uploads/`.
