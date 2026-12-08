// Builds the free, static version of the site into dist/: no back end, orders and enquiries open WhatsApp.
// Usage: node scripts/build-static.mjs        (WHATSAPP=97337201010 to change the number)
import { cpSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb, listProducts } from '../server/db.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist');
const whatsapp = process.env.WHATSAPP || '97337201010';

rmSync(out, { recursive: true, force: true });
cpSync(join(root, 'public'), out, { recursive: true });
rmSync(join(out, 'admin'), { recursive: true, force: true });

const db = openDb(':memory:');
const products = listProducts(db);
writeFileSync(join(out, 'products.json'), JSON.stringify({ currency: 'BHD', whatsapp, products }));
writeFileSync(join(out, 'config.js'), `window.MZ_CONFIG = ${JSON.stringify({ orders: 'whatsapp', whatsapp, productsUrl: '/products.json' })};\n`);
writeFileSync(
  join(out, 'vercel.json'),
  JSON.stringify({
    headers: [
      { source: '/(.*)', headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      ] },
      { source: '/(fonts|images)/(.*)', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800' }] },
    ],
  })
);
console.log(`Built ${out} with ${products.length} product(s), price ${products[0]?.price} BHD, WhatsApp ${whatsapp}`);
