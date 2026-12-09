// Request handler for the Mizan store: static site + JSON API + admin API.
// Pure Node, no dependencies. `createApp(config)` returns a (req, res) handler.
import { readFile, stat } from 'node:fs/promises';
import { join, normalize, extname, sep } from 'node:path';
import { createHmac, timingSafeEqual, randomBytes, createHash } from 'node:crypto';
import { listProducts } from './db.js';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
};

const ORDER_STATUSES = ['new', 'confirmed', 'paid', 'delivered', 'cancelled'];
const PAYMENT_METHODS = {
  whatsapp_confirm: 'Confirm by WhatsApp',
  bank_transfer: 'Bank transfer',
  cash_on_delivery: 'Pay on delivery',
};
const PRODUCT_AR = { foldable: 'ريفورمر بيلاتس قابل للطي' };
const SESSION_MS = 8 * 60 * 60 * 1000;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy': [
    "default-src 'self'",
    "img-src 'self' data:",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "script-src 'self'",
    "connect-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; '),
};

export function createApp(config) {
  const { db, publicDir, adminPassword, sessionSecret } = config;
  const whatsapp = config.whatsapp || '97337201010';
  const trustProxy = !!config.trustProxy;
  const secureCookie = !!config.secureCookie;
  const formLimit = config.formLimitPerHour ?? 8; // orders / enquiries per IP per hour
  const root = normalize(publicDir);

  // ---------- small helpers ----------
  const buckets = new Map();
  function limited(key, max, windowMs) {
    const now = Date.now();
    const b = buckets.get(key) || { n: 0, reset: now + windowMs };
    if (now > b.reset) {
      b.n = 0;
      b.reset = now + windowMs;
    }
    b.n += 1;
    buckets.set(key, b);
    if (buckets.size > 5000) for (const [k, v] of buckets) if (now > v.reset) buckets.delete(k);
    return b.n > max;
  }

  function clientIp(req) {
    if (trustProxy) {
      const xf = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
      if (xf) return xf.slice(0, 64);
    }
    return String(req.socket.remoteAddress || '').slice(0, 64);
  }

  function send(res, status, body, headers = {}) {
    res.writeHead(status, { ...SECURITY_HEADERS, ...headers });
    res.end(body);
  }
  function json(res, status, obj, headers = {}) {
    send(res, status, JSON.stringify(obj), {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...headers,
    });
  }

  async function readJson(req, limit = 20_000) {
    const type = String(req.headers['content-type'] || '');
    if (!type.toLowerCase().startsWith('application/json')) throw new HttpError(415, 'Send JSON');
    const chunks = [];
    let size = 0;
    for await (const c of req) {
      size += c.length;
      if (size > limit) throw new HttpError(413, 'Request too large');
      chunks.push(c);
    }
    try {
      const v = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
      if (v === null || typeof v !== 'object' || Array.isArray(v)) throw new Error('shape');
      return v;
    } catch {
      throw new HttpError(400, 'Invalid JSON');
    }
  }

  // text fields: trimmed, control characters removed, length-checked
  function text(v, field, min, max, { optional = false } = {}) {
    if (v === undefined || v === null || v === '') {
      if (optional) return '';
      throw new HttpError(422, `${field} is required`);
    }
    if (typeof v !== 'string') throw new HttpError(422, `${field} is invalid`);
    const s = v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
    if (s.length < min || s.length > max) {
      throw new HttpError(422, `${field} must be ${min}–${max} characters`);
    }
    return s;
  }

  // ---------- admin sessions (signed, stateless cookie) ----------
  const b64 = (buf) => Buffer.from(buf).toString('base64url');
  function sign(payload) {
    return b64(createHmac('sha256', sessionSecret).update(payload).digest());
  }
  function makeSession() {
    const payload = `${Date.now() + SESSION_MS}.${randomBytes(12).toString('base64url')}`;
    return `${payload}.${sign(payload)}`;
  }
  function validSession(token) {
    if (typeof token !== 'string') return false;
    const i = token.lastIndexOf('.');
    if (i < 0) return false;
    const payload = token.slice(0, i);
    const sig = token.slice(i + 1);
    const good = sign(payload);
    const a = Buffer.from(sig);
    const bb = Buffer.from(good);
    if (a.length !== bb.length || !timingSafeEqual(a, bb)) return false;
    return Number(payload.split('.')[0]) > Date.now();
  }
  function cookies(req) {
    const out = {};
    for (const part of String(req.headers.cookie || '').split(';')) {
      const i = part.indexOf('=');
      if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
    }
    return out;
  }
  const isAdmin = (req) => validSession(cookies(req).mz_admin);
  function requireAdmin(req) {
    if (!isAdmin(req)) throw new HttpError(401, 'Sign in required');
  }
  function sessionCookie(value, maxAgeSec) {
    return `mz_admin=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAgeSec}${secureCookie ? '; Secure' : ''}`;
  }
  function sameOrigin(req) {
    const origin = req.headers.origin;
    if (!origin) return true; // non-browser clients
    try {
      return new URL(origin).host === String(req.headers.host || '');
    } catch {
      return false;
    }
  }
  function passwordOk(candidate) {
    const h = (s) => createHash('sha256').update(String(s)).digest();
    return timingSafeEqual(h(candidate), h(adminPassword));
  }

  const csvCell = (v) => {
    let s = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // neutralise spreadsheet formulas
    return `"${s.replace(/"/g, '""')}"`;
  };

  // ---------- API handlers ----------
  const api = {
    'GET /api/health': (req, res) => json(res, 200, { ok: true }),

    'GET /api/products': (req, res) =>
      json(res, 200, { currency: 'BHD', whatsapp, products: listProducts(db) }),

    'POST /api/orders': async (req, res) => {
      const ip = clientIp(req);
      if (limited(`order:${ip}`, formLimit, 60 * 60 * 1000)) throw new HttpError(429, 'Too many requests, try later');
      const b = await readJson(req);
      if (b.website) return json(res, 201, { ok: true, ref: 'MZ-RECEIVED' }); // honeypot
      const name = text(b.name, 'Name', 2, 80);
      const phone = text(b.phone, 'Phone', 7, 20);
      if (!/^[+0-9][0-9 ()\-]{6,19}$/.test(phone)) throw new HttpError(422, 'Phone looks invalid');
      const email = text(b.email, 'Email', 5, 120, { optional: true });
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(422, 'Email looks invalid');
      const address = text(b.address, 'Address', 5, 200);
      const city = text(b.city, 'City', 2, 60);
      const notes = text(b.notes, 'Notes', 0, 500, { optional: true });
      const payment = String(b.payment_method || '');
      if (!PAYMENT_METHODS[payment]) throw new HttpError(422, 'Choose a payment option');
      const product = db.prepare('SELECT * FROM products WHERE id = ? AND active = 1').get(String(b.product_id || ''));
      if (!product) throw new HttpError(422, 'That setup is not available');

      const created = new Date().toISOString();
      const info = db
        .prepare(
          `INSERT INTO orders (created_at, name, phone, email, address, city, notes, product_id, product_name, price_bhd, payment_method, ip)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(created, name, phone, email, address, city, notes, product.id, product.name, product.price_bhd, payment, ip);
      const id = Number(info.lastInsertRowid);
      const ref = `MZ-${created.slice(0, 7).replace('-', '')}-${String(id).padStart(4, '0')}`;
      db.prepare('UPDATE orders SET ref = ? WHERE id = ?').run(ref, id);

      const msg =
        b.lang === 'en'
          ? `Hello Mizan, I'd like to confirm order ${ref}: ${product.name}, ${product.price_bhd} BHD (early bird pre-order, free Pilates ring included). Name: ${name}.`
          : `مرحباً ميزان، أودّ تأكيد الطلب ${ref}: ${PRODUCT_AR[product.id] || product.name}، ${product.price_bhd} د.ب (عرض الحجز المبكر، حلقة بيلاتس مجانية). الاسم: ${name}.`;
      json(res, 201, {
        ok: true,
        ref,
        product: product.name,
        total: product.price_bhd,
        currency: 'BHD',
        payment: PAYMENT_METHODS[payment],
        whatsappUrl: `https://wa.me/${whatsapp}?text=${encodeURIComponent(msg)}`,
      });
    },

    'POST /api/enquiries': async (req, res) => {
      const ip = clientIp(req);
      if (limited(`enq:${ip}`, formLimit, 60 * 60 * 1000)) throw new HttpError(429, 'Too many requests, try later');
      const b = await readJson(req);
      if (b.website) return json(res, 201, { ok: true }); // honeypot
      const name = text(b.name, 'Name', 2, 80);
      const phone = text(b.phone, 'Phone', 0, 20, { optional: true });
      const email = text(b.email, 'Email', 0, 120, { optional: true });
      if (!phone && !email) throw new HttpError(422, 'Add a phone number or email so we can reply');
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(422, 'Email looks invalid');
      const message = text(b.message, 'Message', 5, 1000);
      db.prepare('INSERT INTO enquiries (created_at, name, phone, email, message, ip) VALUES (?, ?, ?, ?, ?, ?)').run(
        new Date().toISOString(), name, phone, email, message, ip
      );
      if (config.notifyEnquiry) config.notifyEnquiry({ name, phone, email, message }); // fire and forget
      json(res, 201, { ok: true });
    },

    // ----- admin -----
    'POST /api/admin/login': async (req, res) => {
      const ip = clientIp(req);
      if (limited(`login:${ip}`, 10, 15 * 60 * 1000)) throw new HttpError(429, 'Too many attempts, try later');
      const b = await readJson(req, 2_000);
      if (typeof b.password !== 'string' || !passwordOk(b.password)) throw new HttpError(401, 'Wrong password');
      json(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie(makeSession(), SESSION_MS / 1000) });
    },
    'POST /api/admin/logout': (req, res) => json(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie('', 0) }),
    'GET /api/admin/me': (req, res) => json(res, 200, { admin: isAdmin(req) }),

    'GET /api/admin/stats': (req, res) => {
      requireAdmin(req);
      const byStatus = Object.fromEntries(
        db.prepare('SELECT status, COUNT(*) AS n FROM orders GROUP BY status').all().map((r) => [r.status, r.n])
      );
      const revenue = db
        .prepare("SELECT COALESCE(SUM(price_bhd), 0) AS s FROM orders WHERE status IN ('confirmed','paid','delivered')")
        .get().s;
      const openEnquiries = db.prepare('SELECT COUNT(*) AS n FROM enquiries WHERE handled = 0').get().n;
      json(res, 200, { byStatus, revenue, openEnquiries, currency: 'BHD' });
    },

    'GET /api/admin/orders': (req, res, url) => {
      requireAdmin(req);
      const status = url.searchParams.get('status');
      const rows = status && ORDER_STATUSES.includes(status)
        ? db.prepare('SELECT * FROM orders WHERE status = ? ORDER BY id DESC LIMIT 500').all(status)
        : db.prepare('SELECT * FROM orders ORDER BY id DESC LIMIT 500').all();
      json(res, 200, { orders: rows, statuses: ORDER_STATUSES });
    },

    'GET /api/admin/orders.csv': (req, res) => {
      requireAdmin(req);
      const rows = db.prepare('SELECT * FROM orders ORDER BY id DESC').all();
      const head = ['ref', 'created_at', 'status', 'name', 'phone', 'email', 'address', 'city', 'product', 'price_bhd', 'payment', 'notes'];
      const lines = [head.join(',')].concat(
        rows.map((r) =>
          [r.ref, r.created_at, r.status, r.name, r.phone, r.email, r.address, r.city, r.product_name, r.price_bhd, r.payment_method, r.notes]
            .map(csvCell)
            .join(',')
        )
      );
      send(res, 200, lines.join('\n'), {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="mizan-orders.csv"',
        'Cache-Control': 'no-store',
      });
    },

    'GET /api/admin/enquiries': (req, res) => {
      requireAdmin(req);
      json(res, 200, { enquiries: db.prepare('SELECT * FROM enquiries ORDER BY id DESC LIMIT 500').all() });
    },

    'GET /api/admin/products': (req, res) => {
      requireAdmin(req);
      json(res, 200, { products: listProducts(db, { all: true }) });
    },
  };

  // PATCH routes with :id
  async function patchRoute(req, res, url) {
    requireAdmin(req);
    let m;
    if ((m = url.pathname.match(/^\/api\/admin\/orders\/(\d+)$/))) {
      const b = await readJson(req, 2_000);
      if (!ORDER_STATUSES.includes(b.status)) throw new HttpError(422, 'Unknown status');
      const r = db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(b.status, Number(m[1]));
      if (!r.changes) throw new HttpError(404, 'Order not found');
      return json(res, 200, { ok: true });
    }
    if ((m = url.pathname.match(/^\/api\/admin\/enquiries\/(\d+)$/))) {
      const b = await readJson(req, 2_000);
      const r = db.prepare('UPDATE enquiries SET handled = ? WHERE id = ?').run(b.handled ? 1 : 0, Number(m[1]));
      if (!r.changes) throw new HttpError(404, 'Enquiry not found');
      return json(res, 200, { ok: true });
    }
    if ((m = url.pathname.match(/^\/api\/admin\/products\/([a-z0-9_-]{1,40})$/))) {
      const b = await readJson(req, 4_000);
      const cur = db.prepare('SELECT * FROM products WHERE id = ?').get(m[1]);
      if (!cur) throw new HttpError(404, 'Product not found');
      const price = b.price === undefined ? cur.price_bhd : Number(b.price);
      if (!Number.isInteger(price) || price < 0 || price > 100000) throw new HttpError(422, 'Price must be a whole number of BHD');
      const name = b.name === undefined ? cur.name : text(b.name, 'Name', 2, 60);
      const blurb = b.blurb === undefined ? cur.blurb : text(b.blurb, 'Blurb', 0, 120, { optional: true });
      const badge = b.badge === undefined ? cur.badge : text(b.badge, 'Badge', 0, 30, { optional: true });
      const active = b.active === undefined ? cur.active : b.active ? 1 : 0;
      db.prepare('UPDATE products SET name = ?, blurb = ?, badge = ?, price_bhd = ?, active = ? WHERE id = ?').run(
        name, blurb, badge, price, active, m[1]
      );
      return json(res, 200, { ok: true });
    }
    throw new HttpError(404, 'Not found');
  }

  // ---------- static files ----------
  async function serveStatic(req, res, url) {
    let rel = decodeURIComponent(url.pathname);
    if (rel === '/admin' || rel === '/admin/') rel = '/admin/index.html';
    if (rel.endsWith('/')) rel += 'index.html';
    const file = normalize(join(root, rel));
    if (file !== root && !file.startsWith(root + sep)) throw new HttpError(403, 'Forbidden');
    let info;
    try {
      info = await stat(file);
    } catch {
      throw new HttpError(404, 'Not found');
    }
    if (!info.isFile()) throw new HttpError(404, 'Not found');
    const ext = extname(file).toLowerCase();
    const type = MIME[ext];
    if (!type) throw new HttpError(404, 'Not found');
    const data = await readFile(file);
    const isAsset = ext !== '.html';
    send(res, 200, req.method === 'HEAD' ? undefined : data, {
      'Content-Type': type,
      'Content-Length': data.length,
      'Cache-Control': isAsset && (rel.startsWith('/images/') || rel.startsWith('/fonts/')) ? 'public, max-age=604800' : 'no-cache',
    });
  }

  // ---------- main handler ----------
  return async function handler(req, res) {
    try {
      const url = new URL(req.url, 'http://local');
      const method = req.method || 'GET';
      if (url.pathname.startsWith('/api/')) {
        if (method !== 'GET' && method !== 'HEAD' && !sameOrigin(req)) throw new HttpError(403, 'Bad origin');
        if (method === 'PATCH') return await patchRoute(req, res, url);
        const fn = api[`${method === 'HEAD' ? 'GET' : method} ${url.pathname}`];
        if (!fn) throw new HttpError(404, 'Not found');
        return await fn(req, res, url);
      }
      if (method !== 'GET' && method !== 'HEAD') throw new HttpError(405, 'Method not allowed');
      return await serveStatic(req, res, url);
    } catch (err) {
      if (err instanceof HttpError) {
        const wantsJson = String(req.url || '').startsWith('/api/');
        if (wantsJson) return json(res, err.status, { error: err.message });
        return send(res, err.status, err.status === 404 ? 'Not found' : err.message, {
          'Content-Type': 'text/plain; charset=utf-8',
        });
      }
      console.error('Unhandled error:', err);
      if (!res.headersSent) json(res, 500, { error: 'Something went wrong' });
      else res.end();
    }
  };
}
