// SQLite storage (Node's built-in node:sqlite — no npm packages needed).
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export function openDb(file) {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS products (
      id          TEXT PRIMARY KEY,
      name        TEXT NOT NULL,
      blurb       TEXT NOT NULL DEFAULT '',
      badge       TEXT NOT NULL DEFAULT '',
      price_bhd   INTEGER NOT NULL CHECK (price_bhd >= 0),
      includes    TEXT NOT NULL DEFAULT '[]',
      active      INTEGER NOT NULL DEFAULT 1,
      sort        INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS orders (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      ref             TEXT UNIQUE,
      created_at      TEXT NOT NULL,
      status          TEXT NOT NULL DEFAULT 'new',
      name            TEXT NOT NULL,
      phone           TEXT NOT NULL,
      email           TEXT NOT NULL DEFAULT '',
      address         TEXT NOT NULL,
      city            TEXT NOT NULL,
      notes           TEXT NOT NULL DEFAULT '',
      product_id      TEXT NOT NULL,
      product_name    TEXT NOT NULL,
      price_bhd       INTEGER NOT NULL,
      payment_method  TEXT NOT NULL,
      ip              TEXT NOT NULL DEFAULT ''
    );
    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status, id DESC);

    CREATE TABLE IF NOT EXISTS enquiries (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      created_at  TEXT NOT NULL,
      name        TEXT NOT NULL,
      phone       TEXT NOT NULL DEFAULT '',
      email       TEXT NOT NULL DEFAULT '',
      message     TEXT NOT NULL,
      handled     INTEGER NOT NULL DEFAULT 0,
      ip          TEXT NOT NULL DEFAULT ''
    );
  `);

  // Early bird offer: regular price kept in was_bhd (shown struck through when higher than the price).
  if (!db.prepare('PRAGMA table_info(products)').all().some((c) => c.name === 'was_bhd')) {
    db.exec('ALTER TABLE products ADD COLUMN was_bhd INTEGER NOT NULL DEFAULT 0');
  }

  // One product for now: the foldable reformer (comes with a free Pilates ring).
  // Older databases may still hold the previous multi-bundle setups: hide those, keep their order history.
  db.prepare(
    `INSERT OR IGNORE INTO products (id, name, blurb, badge, price_bhd, includes, active, sort)
     VALUES ('foldable', 'Foldable Reformer', 'One foldable reformer, one colour', '', 850, ?, 1, 0)`
  ).run(JSON.stringify(['FREE Pilates ring', 'FREE delivery', 'FREE setup', '1-year springs warranty', '14-day returns']));
  // One-time: move an existing 935 BHD product onto the early bird price (admin can change it afterwards).
  db.prepare(`UPDATE products SET was_bhd = 935, price_bhd = 850 WHERE id = 'foldable' AND was_bhd = 0 AND price_bhd = 935`).run();
  db.prepare(`UPDATE products SET was_bhd = 935 WHERE id = 'foldable' AND was_bhd = 0 AND price_bhd = 850`).run();
  db.prepare(`UPDATE products SET active = 0 WHERE id IN ('reformer', 'starter', 'studio', 'elite')`).run();
  return db;
}

export function listProducts(db, { all = false } = {}) {
  const rows = db
    .prepare(`SELECT * FROM products ${all ? '' : 'WHERE active = 1'} ORDER BY sort, id`)
    .all();
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    blurb: r.blurb,
    badge: r.badge,
    price: r.price_bhd,
    was: r.was_bhd > r.price_bhd ? r.was_bhd : 0,
    includes: JSON.parse(r.includes),
    active: !!r.active,
  }));
}
