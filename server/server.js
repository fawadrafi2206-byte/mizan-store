// Starts the Mizan store. Usage:  node server/server.js
//   PORT=3100  HOST=127.0.0.1  ADMIN_PASSWORD=...  SESSION_SECRET=...  DB_FILE=data/mizan.db
//   RESEND_API_KEY=...  NOTIFY_EMAIL=you@example.com (email alerts for enquiries)
//   WHATSAPP=97337201010  TRUST_PROXY=1 (behind a proxy)  COOKIE_SECURE=1 (HTTPS)
import { createServer } from 'node:http';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.js';
import { createApp } from './app.js';
import { makeNotifier } from './notify.js';

const here = dirname(fileURLToPath(import.meta.url));
const projectRoot = join(here, '..');
const dataDir = join(projectRoot, 'data');
try {
  mkdirSync(dataDir, { recursive: true });
} catch {
  /* read-only app folder is fine when secrets come from the environment */
}

// Secrets: use the environment if set, otherwise generate once and keep in data/ (not committed).
function persistent(envName, file, make) {
  if (process.env[envName]) return process.env[envName];
  const path = join(dataDir, file);
  if (existsSync(path)) return readFileSync(path, 'utf8').trim();
  const v = make();
  writeFileSync(path, v + '\n', { mode: 0o600 });
  return v;
}

const generatedPassword = !process.env.ADMIN_PASSWORD && !existsSync(join(dataDir, 'admin-password.txt'));
const adminPassword = persistent('ADMIN_PASSWORD', 'admin-password.txt', () => randomBytes(9).toString('base64url'));
const sessionSecret = persistent('SESSION_SECRET', 'session-secret.txt', () => randomBytes(32).toString('hex'));

const db = openDb(process.env.DB_FILE || join(dataDir, 'mizan.db'));
const handler = createApp({
  db,
  publicDir: join(projectRoot, 'public'),
  adminPassword,
  sessionSecret,
  whatsapp: process.env.WHATSAPP || '97337201010',
  notifyEnquiry: makeNotifier(),
  trustProxy: process.env.TRUST_PROXY === '1',
  secureCookie: process.env.COOKIE_SECURE === '1',
});

const port = Number(process.env.PORT || 3100);
const host = process.env.HOST || '127.0.0.1';
createServer(handler).listen(port, host, () => {
  console.log(`Mizan store running:  http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`);
  console.log(`Admin dashboard:      http://${host === '0.0.0.0' ? 'localhost' : host}:${port}/admin`);
  if (generatedPassword) {
    console.log(`First run: admin password was generated and saved in data/admin-password.txt`);
  } else if (!process.env.ADMIN_PASSWORD) {
    console.log(`Admin password is in data/admin-password.txt (set ADMIN_PASSWORD to override)`);
  }
});
