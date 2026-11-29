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
      barcode TEXT,
      stockQtyMilli INTEGER DEFAULT 50000,
      lowStockThreshold INTEGER DEFAULT 10000,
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

  // Safe migrations for existing databases
  try { db.exec(`ALTER TABLE products ADD COLUMN barcode TEXT;`); } catch {}
  try { db.exec(`ALTER TABLE products ADD COLUMN stockQtyMilli INTEGER DEFAULT 50000;`); } catch {}
  try { db.exec(`ALTER TABLE products ADD COLUMN lowStockThreshold INTEGER DEFAULT 10000;`); } catch {}

  // Seed products if table is empty
  const countRow = db.prepare('SELECT COUNT(*) as count FROM products').get() as { count: number };
  if (countRow.count === 0) {
    const insert = db.prepare(`
      INSERT INTO products (id, name, aliases, baseUnit, pricePaise, allowedUnits, densityKgPerL, barcode, stockQtyMilli, lowStockThreshold, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
          p.barcode ?? null,
          p.stockQtyMilli ?? 50000,
          p.lowStockThreshold ?? 10000,
          now
        );
      }
    });

    insertMany(SEED_PRODUCTS);
  } else {
    // If table already had products without barcodes, populate default barcodes & stock
    const updateDefaults = db.prepare(`
      UPDATE products SET
        barcode = COALESCE(barcode, ?),
        stockQtyMilli = COALESCE(stockQtyMilli, ?),
        lowStockThreshold = COALESCE(lowStockThreshold, ?)
      WHERE id = ?
    `);
    for (const p of SEED_PRODUCTS) {
      updateDefaults.run(p.barcode ?? null, p.stockQtyMilli ?? 50000, p.lowStockThreshold ?? 10000, p.id);
    }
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
    barcode: r.barcode || undefined,
    stockQtyMilli: r.stockQtyMilli ?? 50000,
    lowStockThreshold: r.lowStockThreshold ?? 10000,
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
    barcode: r.barcode || undefined,
    stockQtyMilli: r.stockQtyMilli ?? 50000,
    lowStockThreshold: r.lowStockThreshold ?? 10000,
  };
}

export function getProductByBarcode(db: Database.Database, barcode: string): Product | null {
  const clean = barcode.trim().toLowerCase();
  const r = db.prepare('SELECT * FROM products WHERE barcode = ? OR LOWER(id) = ?').get(barcode.trim(), clean) as any;
  if (!r) return null;
  return {
    id: r.id,
    name: r.name,
    aliases: JSON.parse(r.aliases),
    baseUnit: r.baseUnit,
    pricePaise: r.pricePaise,
    allowedUnits: JSON.parse(r.allowedUnits),
    densityKgPerL: r.densityKgPerL ?? undefined,
    barcode: r.barcode || undefined,
    stockQtyMilli: r.stockQtyMilli ?? 50000,
    lowStockThreshold: r.lowStockThreshold ?? 10000,
  };
}

export function createProduct(db: Database.Database, p: Product): Product {
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO products (id, name, aliases, baseUnit, pricePaise, allowedUnits, densityKgPerL, barcode, stockQtyMilli, lowStockThreshold, updatedAt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    p.id,
    p.name,
    JSON.stringify(p.aliases || [p.name.toLowerCase()]),
    p.baseUnit,
    p.pricePaise,
    JSON.stringify(p.allowedUnits || [p.baseUnit]),
    p.densityKgPerL ?? null,
    p.barcode ?? null,
    p.stockQtyMilli ?? 50000,
    p.lowStockThreshold ?? 10000,
    now
  );
  return getProductById(db, p.id)!;
}

export function updateProduct(db: Database.Database, id: string, updates: Partial<Product>): Product | null {
  const existing = getProductById(db, id);
  if (!existing) return null;

  const now = new Date().toISOString();
  const name = updates.name ?? existing.name;
  const aliases = updates.aliases ? JSON.stringify(updates.aliases) : JSON.stringify(existing.aliases);
  const baseUnit = updates.baseUnit ?? existing.baseUnit;
  const pricePaise = updates.pricePaise ?? existing.pricePaise;
  const allowedUnits = updates.allowedUnits ? JSON.stringify(updates.allowedUnits) : JSON.stringify(existing.allowedUnits);
  const densityKgPerL = updates.densityKgPerL !== undefined ? updates.densityKgPerL : (existing.densityKgPerL ?? null);
  const barcode = updates.barcode !== undefined ? updates.barcode : (existing.barcode ?? null);
  const stockQtyMilli = updates.stockQtyMilli !== undefined ? updates.stockQtyMilli : (existing.stockQtyMilli ?? 50000);
  const lowStockThreshold = updates.lowStockThreshold !== undefined ? updates.lowStockThreshold : (existing.lowStockThreshold ?? 10000);

  db.prepare(`
    UPDATE products SET
      name = ?, aliases = ?, baseUnit = ?, pricePaise = ?, allowedUnits = ?,
      densityKgPerL = ?, barcode = ?, stockQtyMilli = ?, lowStockThreshold = ?, updatedAt = ?
    WHERE id = ?
  `).run(
    name, aliases, baseUnit, pricePaise, allowedUnits,
    densityKgPerL, barcode, stockQtyMilli, lowStockThreshold, now,
    id
  );

  return getProductById(db, id);
}

export function deleteProduct(db: Database.Database, id: string): boolean {
  const res = db.prepare('DELETE FROM products WHERE id = ?').run(id);
  return res.changes > 0;
}

export function reduceProductStock(
  db: Database.Database,
  items: { productId: string; qtyMilli: number }[],
  allowNegative = false
): void {
  const updateStmt = db.prepare('UPDATE products SET stockQtyMilli = stockQtyMilli - ? WHERE id = ?');
  const getStmt = db.prepare('SELECT stockQtyMilli FROM products WHERE id = ?');

  const executeReduction = db.transaction((lines: { productId: string; qtyMilli: number }[]) => {
    for (const item of lines) {
      if (!allowNegative) {
        const row = getStmt.get(item.productId) as { stockQtyMilli: number } | undefined;
        if (row && row.stockQtyMilli < item.qtyMilli) {
          // If insufficient stock without override, cap stock at 0 instead of throwing or going negative
          db.prepare('UPDATE products SET stockQtyMilli = 0 WHERE id = ?').run(item.productId);
          continue;
        }
      }
      updateStmt.run(item.qtyMilli, item.productId);
    }
  });

  executeReduction(items);
}

export function updateProductPrice(db: Database.Database, id: string, pricePaise: number): Product | null {
  return updateProduct(db, id, { pricePaise });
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

export function getTransactionById(db: Database.Database, id: string): any | null {
  const row = db.prepare('SELECT * FROM transactions WHERE id = ?').get(id) as any;
  if (!row) return null;
  return {
    ...row,
    lines: JSON.parse(row.lines),
  };
}
