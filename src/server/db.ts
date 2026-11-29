import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import { Product } from '../shared/types';
import { SEED_PRODUCTS } from '../shared/products';

export interface StoredTransaction {
  id: string;
  transcript: string;
  language: string;
  totalPaise: number;
  itemCount: number;
  lines: string; // JSON string of BillLine[]
  createdAt: string;
}

export function initDatabase(dbPath?: string): Database.Database {
  const finalPath = dbPath || process.env.DB_PATH || path.join(process.cwd(), 'data', 'vanikirana.db');

  if (finalPath !== ':memory:') {
    const dir = path.dirname(finalPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const db = new Database(finalPath);
  db.pragma('journal_mode = WAL');

  // Schema creation
  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      aliases TEXT NOT NULL,
      baseUnit TEXT NOT NULL,
      pricePaise INTEGER NOT NULL,
      allowedUnits TEXT NOT NULL,
      densityKgPerL REAL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      transcript TEXT NOT NULL,
      language TEXT NOT NULL,
      totalPaise INTEGER NOT NULL,
      itemCount INTEGER NOT NULL,
      lines TEXT NOT NULL,
      createdAt TEXT NOT NULL
    );
  `);

  // Seed products if table is empty
  const countRow = db.prepare('SELECT COUNT(*) as count FROM products').get() as { count: number };
  if (countRow.count === 0) {
    const insert = db.prepare(`
      INSERT INTO products (id, name, aliases, baseUnit, pricePaise, allowedUnits, densityKgPerL, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const now = new Date().toISOString();
    const insertMany = db.transaction((products: Product[]) => {
      for (const p of products) {
        insert.run(
          p.id,
          p.name,
          JSON.stringify(p.aliases),
          p.baseUnit,
          p.pricePaise,
          JSON.stringify(p.allowedUnits),
          p.densityKgPerL ?? null,
          now
        );
      }
    });

    insertMany(SEED_PRODUCTS);
  }

  return db;
}

export function getAllProducts(db: Database.Database): Product[] {
  const rows = db.prepare('SELECT * FROM products ORDER BY name ASC').all() as any[];
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    aliases: JSON.parse(r.aliases),
    baseUnit: r.baseUnit,
    pricePaise: r.pricePaise,
    allowedUnits: JSON.parse(r.allowedUnits),
    densityKgPerL: r.densityKgPerL ?? undefined,
  }));
}

export function getProductById(db: Database.Database, id: string): Product | null {
  const r = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as any;
  if (!r) return null;
  return {
    id: r.id,
    name: r.name,
    aliases: JSON.parse(r.aliases),
    baseUnit: r.baseUnit,
    pricePaise: r.pricePaise,
    allowedUnits: JSON.parse(r.allowedUnits),
    densityKgPerL: r.densityKgPerL ?? undefined,
  };
}

export function updateProductPrice(db: Database.Database, id: string, pricePaise: number): Product | null {
  const now = new Date().toISOString();
  const res = db.prepare('UPDATE products SET pricePaise = ?, updatedAt = ? WHERE id = ?').run(
    pricePaise,
    now,
    id
  );
  if (res.changes === 0) return null;
  return getProductById(db, id);
}

export function saveTransaction(
  db: Database.Database,
  tx: {
    id: string;
    transcript: string;
    language: string;
    totalPaise: number;
    itemCount: number;
    lines: any[];
  }
): StoredTransaction {
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO transactions (id, transcript, language, totalPaise, itemCount, lines, createdAt)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    tx.id,
    tx.transcript,
    tx.language,
    tx.totalPaise,
    tx.itemCount,
    JSON.stringify(tx.lines),
    now
  );

  return {
    id: tx.id,
    transcript: tx.transcript,
    language: tx.language,
    totalPaise: tx.totalPaise,
    itemCount: tx.itemCount,
    lines: JSON.stringify(tx.lines),
    createdAt: now,
  };
}

export function getTransactions(db: Database.Database, limit = 20): any[] {
  const safeLimit = Math.min(Math.max(1, limit), 100);
  const rows = db.prepare('SELECT * FROM transactions ORDER BY createdAt DESC, rowid DESC LIMIT ?').all(safeLimit) as any[];
  return rows.map((r) => ({
    ...r,
    lines: JSON.parse(r.lines),
  }));
}
