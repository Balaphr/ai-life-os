# UtilityHub

A complete, production-shaped SaaS toolbox: **25 working utilities** across PDF, image, text,
developer and calculator categories, plus accounts, subscriptions, usage limits, an admin console
and SEO-friendly marketing pages.

Built with **Next.js 15 (App Router) + TypeScript + Tailwind CSS v4**. Utilities process in the
browser wherever practical, so files stay on the user's device.

---

## Quick start

```bash
npm install          # also copies the pdf.js worker into public/vendor
npm run dev          # http://localhost:3000
```

Production:

```bash
npm run build
npm start
```

### Database

The app uses **better-sqlite3** with a local file at `data/utilityhub.db`. The schema is created
automatically on first boot and seeded from `db/seed-data.json` + `db/tool-content.json`.

```bash
npm run db:migrate   # create tables
npm run db:seed      # insert plans, categories and 25 tools
npm run db:reset     # drop + recreate + seed
```

### Demo accounts

| Role  | Email                   | Password      |
| ----- | ----------------------- | ------------- |
| Admin | `admin@utilityhub.local` | `Admin#12345` |
| User  | `demo@utilityhub.local`  | `Demo#12345`  |

Without an SMTP provider, verification and password-reset emails are written to the `email_outbox`
table and (with `EXPOSE_DEV_LINKS=true`) returned in the API response so the links can be used
directly.

---

## The 25 tools

**PDF** — `pdf-merge`, `pdf-split`, `pdf-rotate`, `pdf-page-reorder`, `images-to-pdf`, `pdf-to-images`
**Image** — `image-resizer`, `image-compressor`, `image-cropper`, `image-format-converter`, `image-rotator`
**Text** — `word-counter`, `case-converter`, `remove-duplicate-lines`, `sort-text-lines`, `text-diff`
**Developer** — `slug-generator`, `json-formatter`, `base64-encoder-decoder`, `url-encoder-decoder`,
`uuid-generator`, `sha-hash-generator`
**Calculator** — `unix-timestamp-converter`, `percentage-calculator`, `unit-converter`

Every tool page renders a real, interactive workspace (no placeholders) plus instructions, examples
and FAQs.

### Server-side processing

Five tools run on the server so they work for logged-in users on any device:
`pdf-merge`, `pdf-split`, `pdf-rotate`, `pdf-page-reorder`, `images-to-pdf`.

- `POST /api/tools/[slug]/process` (multipart `files` + JSON `options`) → `{ downloadUrl, filename, size }`
- Outputs are stored as temporary objects and served from `GET /api/files/[key]`, expiring after
  `TEMP_RETENTION_MINUTES` (default 60).
- Requires an account, an enabled tool and available quota; every run is logged to `usage_logs` and
  `processing_jobs`.

When a visitor is not logged in, those tools fall back to equivalent in-browser processing, so the
tool still works.

---

## Plans and limits

| Plan    | Price/mo | File limit | Daily ops | Monthly ops | Batch | History |
| ------- | -------- | ---------- | --------- | ----------- | ----- | ------- |
| Free    | $0       | 10 MB      | 20        | 200         | 2     | 7 days  |
| Starter | $25      | 25 MB      | 100       | 1,500       | 5     | 30 days |
| Pro     | $49      | 50 MB      | 600       | 6,000       | 25    | 90 days |
| Business| $99      | 100 MB     | 2,500     | 25,000      | 50    | 180 days|
| Agency  | $199     | 200 MB     | 10,000    | 100,000     | 100   | API access |

Limits are enforced server-side by `lib/usage.ts`; browser tools mirror the same limits locally.

### Billing

- **Stripe mode** — set `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_*` and the app
  creates checkouts, customer portals and processes `checkout.session.completed` /
  `customer.subscription.*` webhooks.
- **Demo mode** (default, no keys) — `POST /api/billing/checkout` returns
  `/checkout/demo?plan=<slug>` and `POST /api/billing/checkout/demo` activates the plan locally.

---

## Pages

`/` homepage · `/tools` directory · `/tools/[category]` · `/tools/[slug]` tool pages ·
`/pricing` · `/about` · `/contact` · `/faq` · `/privacy` · `/terms` · `/cookies` ·
`/login` `/register` `/forgot-password` `/reset-password` `/verify-email` ·
`/dashboard` (overview, usage, history, saved tools, subscription, billing, security, account) ·
`/admin` (overview, users, tools, subscriptions, usage, settings, audit log) · `/checkout/demo`.

## API overview

```
POST   /api/auth/{register|login|logout|forgot-password|reset-password|verify-email|resend-verification}
GET    /api/auth/me
GET    /api/tools · /api/tools/categories · /api/tools/[slug]
POST   /api/tools/[slug]/usage
POST   /api/tools/[slug]/process
GET    /api/files/[key]
GET    /api/user/{profile|usage|history|subscription|saved-tools|sessions|billing}
POST   /api/user/{saved-tools|security}
GET    /api/billing/subscription · POST /api/billing/{checkout|checkout/demo|portal}
POST   /api/billing/webhooks/stripe
GET    /api/admin/{overview|users|tools|subscriptions|usage|settings|audit}
PATCH  /api/admin/users/[id] · /api/admin/tools/[id] · /api/admin/settings
POST   /api/admin/tools · /api/admin/users/[id]
POST   /api/contact
```

## Security

- Passwords hashed with **scrypt** (`lib/password.ts`), constant-time comparison.
- Sessions are random tokens stored hashed in the DB, sent as **HTTP-only, SameSite=Lax** cookies.
- Rate limiting on auth, processing, contact and admin mutation endpoints.
- CSRF protection for state-changing requests (origin/referer checks + mutation guard).
- Security headers (HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, CSP-friendly
  defaults) configured in `next.config.mjs`.
- Server authorization checks on every admin and account route.
- Zod validation on every request body; SQL access only through parameterised queries.

## Configuration

See `.env.example` for the full list. Key variables:

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_PATH` | `./data/utilityhub.db` | SQLite file |
| `APP_URL` | `http://localhost:3000` | Canonical site URL (SEO + email links) |
| `EXPOSE_DEV_LINKS` | `false` | Return verification/reset links in API responses |
| `MAX_UPLOAD_MB` | `200` | Hard server upload cap |
| `TEMP_RETENTION_MINUTES` | `60` | Lifetime of server-processed files |
| `STRIPE_SECRET_KEY` | — | Enables Stripe billing when set |
| `SMTP_HOST` / `SMTP_USER` / `SMTP_PASS` | — | Enables real email delivery |

## Scripts

```bash
npm run dev          # dev server
npm run build        # production build
npm start            # serve the production build
npm run db:migrate   # create database tables
npm run db:seed      # seed plans / categories / tools / content
npm run db:reset     # full database reset
npm run typecheck    # tsc --noEmit
```

## Project structure

```
app/            Next.js routes (pages + route handlers)
components/     UI, layout, auth forms, dashboard, admin, tool workspaces
lib/            server libraries (db, auth, plans, usage, billing, email, SEO…)
lib/client-utils.ts   browser-only helpers (hashing, canvas, downloads)
db/             schema.sql, seed-data.json, tool-content.json
scripts/        migrate / seed / reset / asset copy
public/vendor/  generated pdf.js worker (npm install)
```
