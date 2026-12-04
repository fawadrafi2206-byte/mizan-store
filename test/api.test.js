import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';

let server, base, cookie = '';
const PASSWORD = 'test-password-123';

before(async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mizan-test-'));
  writeFileSync(join(dir, 'index.html'), '<h1>home</h1>');
  mkdirSync(join(dir, 'admin'));
  writeFileSync(join(dir, 'admin', 'index.html'), '<h1>admin</h1>');
  writeFileSync(join(dir, 'secret.txt'), 'x'); // served only as .txt
  const db = openDb(':memory:');
  const handler = createApp({ db, publicDir: dir, adminPassword: PASSWORD, sessionSecret: 'secret-for-tests', formLimitPerHour: 1000 });
  server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const post = (path, body, headers = {}) =>
  fetch(base + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}), ...headers },
    body: JSON.stringify(body),
  });
const validOrder = {
  name: 'Sara Ahmed', phone: '+973 3300 1200', email: 'sara@example.com',
  address: 'Villa 12, Road 33, Block 308', city: 'Manama',
  product_id: 'foldable', payment_method: 'whatsapp_confirm', notes: 'Call before delivery',
};

test('serves the site and admin page, sets security headers', async () => {
  const r = await fetch(base + '/');
  assert.equal(r.status, 200);
  assert.match(await r.text(), /home/);
  assert.ok(r.headers.get('content-security-policy'));
  assert.equal(r.headers.get('x-frame-options'), 'DENY');
  assert.match(await (await fetch(base + '/admin')).text(), /admin/);
});

test('blocks path traversal and unknown file types', async () => {
  const raw = await fetch(base + '/%2e%2e/%2e%2e/etc/passwd');
  assert.ok([403, 404].includes(raw.status));
  assert.equal((await fetch(base + '/server/app.js')).status, 404);
});

test('products come from the database', async () => {
  const j = await (await fetch(base + '/api/products')).json();
  assert.equal(j.currency, 'BHD');
  assert.equal(j.products.length, 1);
  assert.equal(j.products[0].id, 'foldable');
  assert.equal(j.products[0].price, 935);
});

test('placing an order stores it and uses the server-side price', async () => {
  const r = await post('/api/orders', { ...validOrder, price: 1 }); // client price is ignored
  assert.equal(r.status, 201);
  const j = await r.json();
  assert.match(j.ref, /^MZ-\d{6}-\d{4}$/);
  assert.equal(j.total, 935);
  assert.match(j.whatsappUrl, /^https:\/\/wa\.me\/97333001200\?text=/);
});

test('order validation rejects bad input', async () => {
  for (const patch of [
    { name: '' }, { phone: 'abc' }, { email: 'nope' }, { address: 'x' },
    { product_id: 'does-not-exist' }, { payment_method: 'bitcoin' },
  ]) {
    const r = await post('/api/orders', { ...validOrder, ...patch });
    assert.equal(r.status, 422, JSON.stringify(patch));
  }
});

test('requires JSON and rejects foreign origins', async () => {
  const r = await fetch(base + '/api/orders', { method: 'POST', body: 'name=x' });
  assert.equal(r.status, 415);
  const o = await post('/api/orders', validOrder, { origin: 'https://evil.example' });
  assert.equal(o.status, 403);
});

test('honeypot silently drops bot submissions', async () => {
  const r = await post('/api/enquiries', { name: 'Bot', message: 'buy now please', email: 'b@b.co', website: 'http://spam' });
  assert.equal(r.status, 201); // looks successful to the bot; checked in the admin test that nothing was stored
});

test('enquiry needs a way to reply', async () => {
  assert.equal((await post('/api/enquiries', { name: 'Noor', message: 'Do you deliver to Riffa?' })).status, 422);
  assert.equal((await post('/api/enquiries', { name: 'Noor', phone: '33001200', message: 'Do you deliver to Riffa?' })).status, 201);
});

test('admin endpoints require a session', async () => {
  for (const p of ['/api/admin/orders', '/api/admin/enquiries', '/api/admin/products', '/api/admin/stats', '/api/admin/orders.csv']) {
    assert.equal((await fetch(base + p)).status, 401, p);
  }
  assert.equal((await post('/api/admin/login', { password: 'wrong' })).status, 401);
});

async function adminJson(path, init) {
  const r = await fetch(base + path, { ...init, headers: { 'content-type': 'application/json', cookie, ...(init?.headers || {}) } });
  return { status: r.status, body: await r.json().catch(() => null), res: r };
}

test('admin can sign in, manage orders, enquiries and prices', async () => {
  const login = await post('/api/admin/login', { password: PASSWORD });
  assert.equal(login.status, 200);
  const setCookie = login.headers.get('set-cookie');
  assert.match(setCookie, /HttpOnly/);
  assert.match(setCookie, /SameSite=Strict/);
  cookie = setCookie.split(';')[0];

  const orders = await adminJson('/api/admin/orders');
  assert.equal(orders.status, 200);
  assert.ok(orders.body.orders.length >= 1);
  const id = orders.body.orders[0].id;

  assert.equal((await adminJson(`/api/admin/orders/${id}`, { method: 'PATCH', body: JSON.stringify({ status: 'bogus' }) })).status, 422);
  assert.equal((await adminJson(`/api/admin/orders/${id}`, { method: 'PATCH', body: JSON.stringify({ status: 'confirmed' }) })).status, 200);

  const stats = await adminJson('/api/admin/stats');
  assert.equal(stats.body.byStatus.confirmed, 1);
  assert.equal(stats.body.revenue, 935);

  const enq = await adminJson('/api/admin/enquiries');
  assert.ok(enq.body.enquiries.length >= 1);
  assert.equal(enq.body.enquiries.some((e) => e.name === 'Bot'), false, 'honeypot submissions are not stored');
  assert.equal((await adminJson(`/api/admin/enquiries/${enq.body.enquiries[0].id}`, { method: 'PATCH', body: JSON.stringify({ handled: true }) })).status, 200);

  assert.equal((await adminJson('/api/admin/products/foldable', { method: 'PATCH', body: JSON.stringify({ price: 1250 }) })).status, 200);
  assert.equal((await adminJson('/api/admin/products/foldable', { method: 'PATCH', body: JSON.stringify({ price: -5 }) })).status, 422);
  const pub = await (await fetch(base + '/api/products')).json();
  assert.equal(pub.products.find((p) => p.id === 'foldable').price, 1250);

  await adminJson('/api/admin/products/foldable', { method: 'PATCH', body: JSON.stringify({ active: false }) });
  const pub2 = await (await fetch(base + '/api/products')).json();
  assert.equal(pub2.products.some((p) => p.id === 'foldable'), false);
  const blocked = await post('/api/orders', { ...validOrder, product_id: 'foldable' });
  assert.equal(blocked.status, 422);
  await adminJson('/api/admin/products/foldable', { method: 'PATCH', body: JSON.stringify({ active: true, price: 935 }) });
});

test('csv export neutralises spreadsheet formulas', async () => {
  await post('/api/orders', { ...validOrder, name: '=HYPERLINK("http://x","click")' });
  const r = await fetch(base + '/api/admin/orders.csv', { headers: { cookie } });
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-type'), /text\/csv/);
  const csv = await r.text();
  assert.ok(csv.includes(`"'=HYPERLINK`), 'formula cell must be prefixed with an apostrophe');
});

test('login is rate limited', async () => {
  let last;
  for (let i = 0; i < 12; i++) last = await post('/api/admin/login', { password: 'nope' + i });
  assert.equal(last.status, 429);
});
