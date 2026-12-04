# Mizan Pilates — storefront, orders API and admin

One small Node app that serves the website, takes orders and enquiries, and gives you an admin dashboard.
No npm packages to install. Needs **Node 22.13 or newer** (it uses Node's built-in SQLite).

## Run it

```bash
npm start
```

- Website: http://127.0.0.1:3100
- Admin: http://127.0.0.1:3100/admin
- First run creates the database in `data/` and saves a random admin password in `data/admin-password.txt`.
  Set your own with `ADMIN_PASSWORD=... npm start`.

Run the tests with `npm test`.

## What it does

| Part | What |
| --- | --- |
| Website (`public/`) | The page you see, built from your own photos. Arabic is the default language with an English switch (`public/i18n.js` holds the English text). The product and price are read from the database. |
| Orders | "Order now" collects name, phone, address, city and payment preference, saves the order, gives the customer a reference like `MZ-202611-0001` and a pre-filled WhatsApp confirmation link. The price is always taken from the server, never from the browser. |
| Enquiries | The contact form saves messages so nothing is lost. |
| Admin (`/admin`) | Password sign-in. See orders and change their status (new, confirmed, paid, delivered, cancelled), download all orders as CSV, mark enquiries handled, edit the product name and price, or hide it from the site. |

No payment is taken on the site. Customers choose "confirm by WhatsApp", bank transfer or pay on delivery.
To add card / BenefitPay / Tap checkout later you need a merchant account; the place to plug it in is the
`POST /api/orders` handler in `server/app.js`.

## Settings (environment variables)

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | `3100` | Port to listen on |
| `HOST` | `127.0.0.1` | Use `0.0.0.0` to accept outside connections (hosting) |
| `ADMIN_PASSWORD` | generated | Admin password |
| `SESSION_SECRET` | generated | Signs admin session cookies |
| `DB_FILE` | `data/mizan.db` | Where orders are stored — **keep this on a persistent disk when hosting** |
| `WHATSAPP` | `97333001200` | Number for confirmation links (digits only, with country code) |
| `TRUST_PROXY` | off | Set `1` behind a proxy / load balancer so rate limits see real visitor IPs |
| `COOKIE_SECURE` | off | Set `1` when served over HTTPS |

## API

Public: `GET /api/products`, `POST /api/orders`, `POST /api/enquiries`, `GET /api/health`.
Admin (cookie session): `POST /api/admin/login`, `GET /api/admin/{stats,orders,orders.csv,enquiries,products}`,
`PATCH /api/admin/orders/:id`, `PATCH /api/admin/enquiries/:id`, `PATCH /api/admin/products/:id`.

## Security notes

- Admin sessions are signed, `HttpOnly`, `SameSite=Strict` cookies that expire after 8 hours; login is rate limited.
- Order and enquiry forms are validated on the server, rate limited per visitor, and have a hidden spam trap.
- All database access uses prepared statements; the admin page never inserts customer text as HTML; CSV export
  neutralises spreadsheet formulas.
- Strict `Content-Security-Policy` and other security headers on every response.
- Put it behind HTTPS in production (hosts like Render, Railway and Fly do this for you).

## Hosting

Any host that runs Node or Docker works (`Dockerfile` included). Give it a persistent disk for `DB_FILE`,
set `HOST=0.0.0.0`, `ADMIN_PASSWORD`, `TRUST_PROXY=1` and `COOKIE_SECURE=1`. Static-only hosts (Netlify, Vercel
static) can show the pages but cannot run the orders API.

## Photos

`public/images/` holds 24 web-sized photos from `MIZAN PHOTO GALLERY` (each in a full and an `-sm` size).
