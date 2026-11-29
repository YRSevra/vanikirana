import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import {
  Product,
  Purchase,
  Expense,
  ExpenseCategory,
  StockMovement,
  ReorderItem,
  MonthlyAnalytics,
  BillLine,
} from '../shared/types';
import { SEED_PRODUCTS } from '../shared/products';
import { roundHalfUpPaise } from '../shared/billing';
import { normalizeProductQuantity } from '../shared/units';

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
      purchasePricePaise INTEGER DEFAULT 0,
      category TEXT DEFAULT 'Grocery',
      allowedUnits TEXT NOT NULL,
      densityKgPerL REAL,
      barcode TEXT,
      stockQtyMilli INTEGER DEFAULT 50000,
      lowStockThreshold INTEGER DEFAULT 10000,
      supplierName TEXT DEFAULT '',
      lastPurchaseDate TEXT,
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

    CREATE TABLE IF NOT EXISTS purchases (
      id TEXT PRIMARY KEY,
      productId TEXT NOT NULL,
      productName TEXT NOT NULL,
      qtyMilli INTEGER NOT NULL,
      unit TEXT NOT NULL,
      purchasePricePaise INTEGER NOT NULL,
      totalCostPaise INTEGER NOT NULL,
      supplierName TEXT,
      purchaseDate TEXT NOT NULL,
      notes TEXT,
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id TEXT PRIMARY KEY,
      amountPaise INTEGER NOT NULL,
      category TEXT NOT NULL,
      expenseDate TEXT NOT NULL,
      description TEXT NOT NULL,
      paymentMethod TEXT DEFAULT 'cash',
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS stock_movements (
      id TEXT PRIMARY KEY,
      productId TEXT NOT NULL,
      productName TEXT NOT NULL,
      changeQtyMilli INTEGER NOT NULL,
      type TEXT NOT NULL,
      referenceId TEXT,
      beforeStockMilli INTEGER NOT NULL,
      afterStockMilli INTEGER NOT NULL,
      createdAt TEXT NOT NULL
    );
  `);

  // Safe migrations for existing databases (run BEFORE index creation on new columns)
  try { db.exec(`ALTER TABLE products ADD COLUMN barcode TEXT;`); } catch { }
  try { db.exec(`ALTER TABLE products ADD COLUMN stockQtyMilli INTEGER DEFAULT 50000;`); } catch { }
  try { db.exec(`ALTER TABLE products ADD COLUMN lowStockThreshold INTEGER DEFAULT 10000;`); } catch { }
  try { db.exec(`ALTER TABLE products ADD COLUMN purchasePricePaise INTEGER DEFAULT 0;`); } catch { }
  try { db.exec(`ALTER TABLE products ADD COLUMN category TEXT DEFAULT 'Grocery';`); } catch { }
  try { db.exec(`ALTER TABLE products ADD COLUMN supplierName TEXT DEFAULT '';`); } catch { }
  try { db.exec(`ALTER TABLE products ADD COLUMN lastPurchaseDate TEXT;`); } catch { }

  // Safe indexes creation
  try {
    db.exec(`
      CREATE INDEX IF NOT EXISTS idx_products_barcode ON products(barcode);
      CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
      CREATE INDEX IF NOT EXISTS idx_purchases_date ON purchases(purchaseDate);
      CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(expenseDate);
      CREATE INDEX IF NOT EXISTS idx_transactions_created ON transactions(createdAt);
      CREATE INDEX IF NOT EXISTS idx_stock_movements_prod ON stock_movements(productId);
    `);
  } catch { }

  // Seed products if table is empty
  const countRow = db.prepare('SELECT COUNT(*) as count FROM products').get() as { count: number };
  if (countRow.count === 0) {
    const insert = db.prepare(`
      INSERT INTO products (
        id, name, aliases, baseUnit, pricePaise, purchasePricePaise, category,
        allowedUnits, densityKgPerL, barcode, stockQtyMilli, lowStockThreshold,
        supplierName, lastPurchaseDate, updatedAt
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
          p.purchasePricePaise ?? Math.round(p.pricePaise * 0.8),
          p.category ?? 'Grocery',
          JSON.stringify(p.allowedUnits),
          p.densityKgPerL ?? null,
          p.barcode ?? null,
          p.stockQtyMilli ?? 50000,
          p.lowStockThreshold ?? 10000,
          p.supplierName ?? '',
          p.lastPurchaseDate ?? now.substring(0, 10),
          now
        );
      }
    });

    insertMany(SEED_PRODUCTS);
  } else {
    // If table already had products, ensure defaults for category and purchasePricePaise
    const updateDefaults = db.prepare(`
      UPDATE products SET
        barcode = COALESCE(barcode, ?),
        stockQtyMilli = COALESCE(stockQtyMilli, ?),
        lowStockThreshold = COALESCE(lowStockThreshold, ?),
        purchasePricePaise = CASE WHEN purchasePricePaise IS NULL OR purchasePricePaise = 0 THEN ? ELSE purchasePricePaise END,
        category = CASE WHEN category IS NULL OR category = 'Grocery' THEN ? ELSE category END,
        supplierName = CASE WHEN supplierName IS NULL OR supplierName = '' THEN ? ELSE supplierName END,
        lastPurchaseDate = COALESCE(lastPurchaseDate, ?)
      WHERE id = ?
    `);
    const today = new Date().toISOString().substring(0, 10);
    for (const p of SEED_PRODUCTS) {
      updateDefaults.run(
        p.barcode ?? null,
        p.stockQtyMilli ?? 50000,
        p.lowStockThreshold ?? 10000,
        p.purchasePricePaise ?? Math.round(p.pricePaise * 0.8),
        p.category ?? 'Grocery',
        p.supplierName ?? '',
        p.lastPurchaseDate ?? today,
        p.id
      );
    }
  }

  return db;
}

function mapProductRow(r: any): Product {
  return {
    id: r.id,
    name: r.name,
    aliases: JSON.parse(r.aliases),
    baseUnit: r.baseUnit,
    pricePaise: r.pricePaise,
    purchasePricePaise: r.purchasePricePaise ?? Math.round(r.pricePaise * 0.8),
    category: r.category ?? 'Grocery',
    allowedUnits: JSON.parse(r.allowedUnits),
    densityKgPerL: r.densityKgPerL ?? undefined,
    barcode: r.barcode || undefined,
    stockQtyMilli: r.stockQtyMilli ?? 50000,
    lowStockThreshold: r.lowStockThreshold ?? 10000,
    supplierName: r.supplierName || undefined,
    lastPurchaseDate: r.lastPurchaseDate || undefined,
  };
}

export function getAllProducts(db: Database.Database): Product[] {
  const rows = db.prepare('SELECT * FROM products ORDER BY name ASC').all() as any[];
  return rows.map(mapProductRow);
}

export function getProductById(db: Database.Database, id: string): Product | null {
  const r = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as any;
  if (!r) return null;
  return mapProductRow(r);
}

export function getProductByBarcode(db: Database.Database, barcode: string): Product | null {
  const clean = barcode.trim().toLowerCase();
  const r = db.prepare('SELECT * FROM products WHERE barcode = ? OR LOWER(id) = ?').get(barcode.trim(), clean) as any;
  if (!r) return null;
  return mapProductRow(r);
}

export function createProduct(db: Database.Database, p: Product): Product {
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO products (
      id, name, aliases, baseUnit, pricePaise, purchasePricePaise, category,
      allowedUnits, densityKgPerL, barcode, stockQtyMilli, lowStockThreshold,
      supplierName, lastPurchaseDate, updatedAt
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    p.id,
    p.name,
    JSON.stringify(p.aliases || [p.name.toLowerCase()]),
    p.baseUnit,
    p.pricePaise,
    p.purchasePricePaise ?? Math.round(p.pricePaise * 0.8),
    p.category || 'Grocery',
    JSON.stringify(p.allowedUnits || [p.baseUnit]),
    p.densityKgPerL ?? null,
    p.barcode ?? null,
    p.stockQtyMilli ?? 50000,
    p.lowStockThreshold ?? 10000,
    p.supplierName ?? '',
    p.lastPurchaseDate ?? now.substring(0, 10),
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
  const purchasePricePaise = updates.purchasePricePaise !== undefined ? updates.purchasePricePaise : (existing.purchasePricePaise ?? 0);
  const category = updates.category !== undefined ? updates.category : (existing.category ?? 'Grocery');
  const allowedUnits = updates.allowedUnits ? JSON.stringify(updates.allowedUnits) : JSON.stringify(existing.allowedUnits);
  const densityKgPerL = updates.densityKgPerL !== undefined ? updates.densityKgPerL : (existing.densityKgPerL ?? null);
  const barcode = updates.barcode !== undefined ? updates.barcode : (existing.barcode ?? null);
  const stockQtyMilli = updates.stockQtyMilli !== undefined ? updates.stockQtyMilli : (existing.stockQtyMilli ?? 50000);
  const lowStockThreshold = updates.lowStockThreshold !== undefined ? updates.lowStockThreshold : (existing.lowStockThreshold ?? 10000);
  const supplierName = updates.supplierName !== undefined ? updates.supplierName : (existing.supplierName ?? '');
  const lastPurchaseDate = updates.lastPurchaseDate !== undefined ? updates.lastPurchaseDate : (existing.lastPurchaseDate ?? null);

  db.prepare(`
    UPDATE products SET
      name = ?, aliases = ?, baseUnit = ?, pricePaise = ?, purchasePricePaise = ?, category = ?,
      allowedUnits = ?, densityKgPerL = ?, barcode = ?, stockQtyMilli = ?, lowStockThreshold = ?,
      supplierName = ?, lastPurchaseDate = ?, updatedAt = ?
    WHERE id = ?
  `).run(
    name, aliases, baseUnit, pricePaise, purchasePricePaise, category,
    allowedUnits, densityKgPerL, barcode, stockQtyMilli, lowStockThreshold,
    supplierName, lastPurchaseDate, now,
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

/**
 * Atomic billing transaction with automatic stock deduction and movement tracking
 */
export function saveTransactionWithAtomicStockDeduction(
  db: Database.Database,
  tx: {
    id: string;
    transcript: string;
    language: string;
    totalPaise: number;
    itemCount: number;
    lines: BillLine[];
  },
  options: { allowNegative?: boolean } = {}
): StoredTransaction {
  const executeAtomic = db.transaction(() => {
    // 1. Idempotency check: Ensure transaction ID is not duplicate to prevent double deduction
    const existing = db.prepare('SELECT id FROM transactions WHERE id = ?').get(tx.id);
    if (existing) {
      throw new Error(`Duplicate transaction: ${tx.id} has already been saved.`);
    }

    const now = new Date().toISOString();
    const getProductStmt = db.prepare('SELECT * FROM products WHERE id = ?');
    const updateStockStmt = db.prepare('UPDATE products SET stockQtyMilli = ? WHERE id = ?');
    const insertMovementStmt = db.prepare(`
      INSERT INTO stock_movements (id, productId, productName, changeQtyMilli, type, referenceId, beforeStockMilli, afterStockMilli, createdAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    // 2. Process and deduct stock for each line item
    for (const line of tx.lines) {
      const prodRow = getProductStmt.get(line.productId) as any;
      if (!prodRow) {
        throw new Error(`Product not found during checkout: ${line.productId}`);
      }

      const beforeStock = prodRow.stockQtyMilli ?? 0;
      const soldQty = line.qtyMilli;

      if (!options.allowNegative && beforeStock < soldQty) {
        throw new Error(
          `Insufficient stock for ${prodRow.name}: available ${beforeStock / 1000} ${prodRow.baseUnit}, requested ${soldQty / 1000} ${prodRow.baseUnit}`
        );
      }

      const afterStock = beforeStock - soldQty;
      updateStockStmt.run(afterStock, line.productId);
      const movId = `sm_sale_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      insertMovementStmt.run(
        movId,
        prodRow.id,
        prodRow.name,
        -soldQty,
        'sale',
        tx.id,
        beforeStock,
        afterStock,
        now
      );
    }

    // 3. Save the transaction record permanently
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
  });

  return executeAtomic();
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
  // Uses atomic method with stock deduction for consistency
  return saveTransactionWithAtomicStockDeduction(db, tx as any);
}

export function getTransactions(db: Database.Database, limit = 50): any[] {
  const safeLimit = Math.min(Math.max(1, limit), 200);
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

/**
 * Record a new stock purchase entry
 */
export function createPurchase(
  db: Database.Database,
  data: {
    productId: string;
    qtyMilli: number;
    unit?: string;
    purchasePricePaise: number;
    supplierName?: string;
    purchaseDate: string;
    notes?: string;
  }
): Purchase {
  if (data.qtyMilli <= 0 || !Number.isInteger(data.qtyMilli)) {
    throw new Error('Quantity received must be a positive integer in milli-units');
  }
  if (data.purchasePricePaise < 0 || !Number.isInteger(data.purchasePricePaise)) {
    throw new Error('Purchase price must be a non-negative integer in paise');
  }

  const executePurchase = db.transaction(() => {
    const prod = getProductById(db, data.productId);
    if (!prod) {
      throw new Error(`Product not found: ${data.productId}`);
    }

    const requestedUnit = (data.unit as any) || prod.baseUnit;
    const norm = normalizeProductQuantity(data.qtyMilli, requestedUnit, prod);
    if (norm.error) {
      throw new Error(`Invalid purchase quantity/unit: ${norm.error}`);
    }

    const baseQtyMilli = norm.baseQtyMilli;
    const beforeStock = prod.stockQtyMilli ?? 0;
    const afterStock = beforeStock + baseQtyMilli;

    // Calculate weighted average cost basis using exact integer arithmetic:
    // Existing value = beforeStock * existingPurchasePrice
    // New purchase value = baseQtyMilli * purchasePricePaise
    const existingCost = prod.purchasePricePaise ?? Math.round(prod.pricePaise * 0.8);
    let weightedCostPaise = data.purchasePricePaise;
    if (beforeStock > 0 && afterStock > 0) {
      const totalCostValue = (BigInt(beforeStock) * BigInt(existingCost)) + (BigInt(data.qtyMilli) * BigInt(data.purchasePricePaise));
      weightedCostPaise = Number((totalCostValue + BigInt(afterStock) / 2n) / BigInt(afterStock));
    }

    const unit = (data.unit as any) || prod.baseUnit;
    const totalCostPaise = roundHalfUpPaise(data.qtyMilli, data.purchasePricePaise);
    const now = new Date().toISOString();
    const purchaseId = `po_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    // Update product stock, weighted purchase cost, last purchase date and supplier
    db.prepare(`
      UPDATE products SET
        stockQtyMilli = ?,
        purchasePricePaise = ?,
        lastPurchaseDate = ?,
        supplierName = COALESCE(NULLIF(?, ''), supplierName),
        updatedAt = ?
      WHERE id = ?
    `).run(
      afterStock,
      weightedCostPaise,
      data.purchaseDate || now.substring(0, 10),
      data.supplierName || '',
      now,
      prod.id
    );

    // Insert purchase record
    db.prepare(`
      INSERT INTO purchases (id, productId, productName, qtyMilli, unit, purchasePricePaise, totalCostPaise, supplierName, purchaseDate, notes, createdAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      purchaseId,
      prod.id,
      prod.name,
      baseQtyMilli,
      prod.baseUnit,
      data.purchasePricePaise,
      totalCostPaise,
      data.supplierName || prod.supplierName || '',
      data.purchaseDate || now.substring(0, 10),
      data.notes || '',
      now
    );

    // Insert stock movement record
    const movId = `sm_po_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    db.prepare(`
      INSERT INTO stock_movements (id, productId, productName, changeQtyMilli, type, referenceId, beforeStockMilli, afterStockMilli, createdAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      movId,
      prod.id,
      prod.name,
      baseQtyMilli,
      'purchase',
      purchaseId,
      beforeStock,
      afterStock,
      now
    );

    return {
      id: purchaseId,
      productId: prod.id,
      productName: prod.name,
      qtyMilli: baseQtyMilli,
      unit: prod.baseUnit,
      purchasePricePaise: data.purchasePricePaise,
      totalCostPaise,
      supplierName: data.supplierName || prod.supplierName,
      purchaseDate: data.purchaseDate || now.substring(0, 10),
      notes: data.notes,
      createdAt: now,
    };
  });

  return executePurchase();
}

export function getPurchases(
  db: Database.Database,
  options: { limit?: number; month?: string; productId?: string } = {}
): Purchase[] {
  let query = 'SELECT * FROM purchases WHERE 1=1';
  const params: any[] = [];

  if (options.productId) {
    query += ' AND productId = ?';
    params.push(options.productId);
  }
  if (options.month) {
    query += ' AND purchaseDate LIKE ?';
    params.push(`${options.month}%`);
  }

  query += ' ORDER BY purchaseDate DESC, createdAt DESC LIMIT ?';
  params.push(options.limit || 100);

  const rows = db.prepare(query).all(...params) as any[];
  return rows.map((r) => ({
    id: r.id,
    productId: r.productId,
    productName: r.productName,
    qtyMilli: r.qtyMilli,
    unit: r.unit,
    purchasePricePaise: r.purchasePricePaise,
    totalCostPaise: r.totalCostPaise,
    supplierName: r.supplierName || undefined,
    purchaseDate: r.purchaseDate,
    notes: r.notes || undefined,
    createdAt: r.createdAt,
  }));
}

/**
 * Record a business expense
 */
export function createExpense(
  db: Database.Database,
  data: {
    amountPaise: number;
    category: ExpenseCategory;
    expenseDate: string;
    description: string;
    paymentMethod?: 'cash' | 'upi' | 'bank_transfer' | 'other';
  }
): Expense {
  if (data.amountPaise <= 0 || !Number.isInteger(data.amountPaise)) {
    throw new Error('Expense amount must be a positive integer in paise');
  }
  if (!data.description || !data.description.trim()) {
    throw new Error('Expense description is required');
  }

  const id = `exp_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const now = new Date().toISOString();
  const date = data.expenseDate || now.substring(0, 10);
  const paymentMethod = data.paymentMethod || 'cash';

  db.prepare(`
    INSERT INTO expenses (id, amountPaise, category, expenseDate, description, paymentMethod, createdAt)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    data.amountPaise,
    data.category,
    date,
    data.description.trim(),
    paymentMethod,
    now
  );

  return {
    id,
    amountPaise: data.amountPaise,
    category: data.category,
    expenseDate: date,
    description: data.description.trim(),
    paymentMethod,
    createdAt: now,
  };
}

export function getExpenses(
  db: Database.Database,
  options: { month?: string; category?: string; limit?: number } = {}
): Expense[] {
  let query = 'SELECT * FROM expenses WHERE 1=1';
  const params: any[] = [];

  if (options.category) {
    query += ' AND category = ?';
    params.push(options.category);
  }
  if (options.month) {
    query += ' AND expenseDate LIKE ?';
    params.push(`${options.month}%`);
  }

  query += ' ORDER BY expenseDate DESC, createdAt DESC LIMIT ?';
  params.push(options.limit || 100);

  const rows = db.prepare(query).all(...params) as any[];
  return rows.map((r) => ({
    id: r.id,
    amountPaise: r.amountPaise,
    category: r.category as ExpenseCategory,
    expenseDate: r.expenseDate,
    description: r.description,
    paymentMethod: r.paymentMethod,
    createdAt: r.createdAt,
  }));
}

export function deleteExpense(db: Database.Database, id: string): boolean {
  const res = db.prepare('DELETE FROM expenses WHERE id = ?').run(id);
  return res.changes > 0;
}

/**
 * Get stock movements audit history
 */
export function getStockMovements(
  db: Database.Database,
  options: { productId?: string; limit?: number } = {}
): StockMovement[] {
  let query = 'SELECT * FROM stock_movements WHERE 1=1';
  const params: any[] = [];

  if (options.productId) {
    query += ' AND productId = ?';
    params.push(options.productId);
  }

  query += ' ORDER BY createdAt DESC LIMIT ?';
  params.push(options.limit || 100);

  const rows = db.prepare(query).all(...params) as any[];
  return rows.map((r) => ({
    id: r.id,
    productId: r.productId,
    productName: r.productName,
    changeQtyMilli: r.changeQtyMilli,
    type: r.type,
    referenceId: r.referenceId || undefined,
    beforeStockMilli: r.beforeStockMilli,
    afterStockMilli: r.afterStockMilli,
    createdAt: r.createdAt,
  }));
}

/**
 * Get automatic smart reorder replenishment list
 */
export function getReorderList(db: Database.Database): ReorderItem[] {
  const rows = db.prepare(`
    SELECT * FROM products
    WHERE stockQtyMilli <= lowStockThreshold
    ORDER BY stockQtyMilli ASC, name ASC
  `).all() as any[];

  return rows.map((r) => {
    const currentStock = r.stockQtyMilli ?? 0;
    const threshold = r.lowStockThreshold ?? 10000;
    // Suggested purchase quantity: target double the threshold minus remaining stock, min threshold
    const targetStock = threshold * 2;
    const suggested = Math.max(threshold, targetStock - Math.max(0, currentStock));
    const costPaise = r.purchasePricePaise ?? Math.round(r.pricePaise * 0.8);
    const estimatedCostPaise = Math.round((suggested / 1000) * costPaise);

    return {
      productId: r.id,
      productName: r.name,
      category: r.category ?? 'Grocery',
      currentStockQtyMilli: currentStock,
      lowStockThreshold: threshold,
      suggestedQtyMilli: suggested,
      unit: r.baseUnit,
      purchasePricePaise: costPaise,
      estimatedCostPaise,
      supplierName: r.supplierName || undefined,
    };
  });
}

/**
 * Calculate Monthly Business Analytics (Sales, COGS, Gross Profit, Expenses, Net Profit, Inventory Value)
 */
export function getMonthlyAnalytics(db: Database.Database, month: string): MonthlyAnalytics {
  const monthPrefix = month.trim(); // e.g. "2026-11"

  // 1. Fetch transactions for the month
  const txRows = db.prepare(`
    SELECT * FROM transactions
    WHERE createdAt LIKE ?
    ORDER BY createdAt ASC
  `).all(`${monthPrefix}%`) as any[];

  let salesRevenuePaise = 0;
  let cogsPaise = 0;
  const productSalesMap = new Map<string, { name: string; qtyMilli: number; unit: string; revenuePaise: number; profitPaise: number }>();

  // Product price lookup cache
  const allProducts = getAllProducts(db);
  const productCostMap = new Map<string, number>();
  for (const p of allProducts) {
    productCostMap.set(p.id, p.purchasePricePaise ?? Math.round(p.pricePaise * 0.8));
  }

  for (const tx of txRows) {
    salesRevenuePaise += tx.totalPaise;
    const lines: BillLine[] = JSON.parse(tx.lines);

    for (const line of lines) {
      const costPerUnitPaise = line.costPricePaise ?? productCostMap.get(line.productId) ?? Math.round(line.unitPricePaise * 0.8);
      const lineCostPaise = roundHalfUpPaise(line.qtyMilli, costPerUnitPaise);
      cogsPaise += lineCostPaise;

      const lineProfit = line.lineTotalPaise - lineCostPaise;
      const current = productSalesMap.get(line.productId) || {
        name: line.name,
        qtyMilli: 0,
        unit: line.unit,
        revenuePaise: 0,
        profitPaise: 0,
      };
      current.qtyMilli += line.qtyMilli;
      current.revenuePaise += line.lineTotalPaise;
      current.profitPaise += lineProfit;
      productSalesMap.set(line.productId, current);
    }
  }

  // Gross Profit = Sales Revenue - Cost of Goods Sold
  const grossProfitPaise = salesRevenuePaise - cogsPaise;

  // 2. Fetch Operating Expenses for the month
  const expenseRows = db.prepare(`
    SELECT * FROM expenses
    WHERE expenseDate LIKE ?
  `).all(`${monthPrefix}%`) as any[];

  let operatingExpensesPaise = 0;
  const expenseCatMap = new Map<ExpenseCategory, { amountPaise: number; count: number }>();

  for (const exp of expenseRows) {
    operatingExpensesPaise += exp.amountPaise;
    const cat = exp.category as ExpenseCategory;
    const current = expenseCatMap.get(cat) || { amountPaise: 0, count: 0 };
    current.amountPaise += exp.amountPaise;
    current.count += 1;
    expenseCatMap.set(cat, current);
  }

  // Net Profit = Gross Profit - Operating Expenses
  const netProfitPaise = grossProfitPaise - operatingExpensesPaise;

  // 3. Total Purchase Value for the month
  const purchaseRows = db.prepare(`
    SELECT SUM(totalCostPaise) as total FROM purchases
    WHERE purchaseDate LIKE ?
  `).get(`${monthPrefix}%`) as { total: number | null };
  const purchaseValuePaise = purchaseRows?.total || 0;

  // 4. Current Inventory Asset Value & Stock Health
  let inventoryValuePaise = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;

  for (const p of allProducts) {
    const stockMilli = p.stockQtyMilli ?? 0;
    const cost = p.purchasePricePaise ?? Math.round(p.pricePaise * 0.8);
    if (stockMilli > 0) {
      inventoryValuePaise += Math.round((stockMilli / 1000) * cost);
    }
    if (stockMilli <= 0) {
      outOfStockCount++;
    } else if (stockMilli <= (p.lowStockThreshold ?? 10000)) {
      lowStockCount++;
    }
  }

  // 5. Top selling products
  const topSellingProducts = Array.from(productSalesMap.entries())
    .map(([productId, val]) => ({
      productId,
      name: val.name,
      qtyMilli: val.qtyMilli,
      unit: val.unit,
      revenuePaise: val.revenuePaise,
      profitPaise: val.profitPaise,
    }))
    .sort((a, b) => b.revenuePaise - a.revenuePaise)
    .slice(0, 10);

  // 6. Expense breakdown
  const expenseBreakdown = Array.from(expenseCatMap.entries()).map(([category, val]) => ({
    category,
    amountPaise: val.amountPaise,
    count: val.count,
  }));

  return {
    period: monthPrefix,
    salesRevenuePaise,
    cogsPaise,
    grossProfitPaise,
    operatingExpensesPaise,
    netProfitPaise,
    purchaseValuePaise,
    inventoryValuePaise,
    transactionCount: txRows.length,
    lowStockCount,
    outOfStockCount,
    topSellingProducts,
    expenseBreakdown,
  };
}

import type { DatabaseAdapter } from './db-adapter';
export type { DatabaseAdapter };

export class SqliteDatabaseAdapter implements DatabaseAdapter {
  kind = 'sqlite' as const;
  public db: Database.Database;

  constructor(dbOrPath?: Database.Database | string) {
    if (typeof dbOrPath === 'string' || !dbOrPath) {
      this.db = initDatabase(typeof dbOrPath === 'string' ? dbOrPath : undefined);
    } else {
      this.db = dbOrPath;
    }
  }

  async getAllProducts(): Promise<Product[]> {
    return getAllProducts(this.db);
  }

  async getProductById(id: string): Promise<Product | null> {
    return getProductById(this.db, id);
  }

  async getProductByBarcode(barcode: string): Promise<Product | null> {
    return getProductByBarcode(this.db, barcode);
  }

  async createProduct(p: Product): Promise<Product> {
    return createProduct(this.db, p);
  }

  async updateProduct(id: string, updates: Partial<Product>): Promise<Product | null> {
    return updateProduct(this.db, id, updates);
  }

  async deleteProduct(id: string): Promise<boolean> {
    return deleteProduct(this.db, id);
  }

  async reduceProductStock(items: { productId: string; qtyMilli: number }[], allowNegative = false): Promise<void> {
    reduceProductStock(this.db, items, allowNegative);
  }

  async updateProductPrice(id: string, pricePaise: number): Promise<Product | null> {
    return updateProductPrice(this.db, id, pricePaise);
  }

  async saveTransaction(tx: any): Promise<StoredTransaction> {
    return saveTransaction(this.db, tx);
  }

  async saveTransactionWithAtomicStockDeduction(
    tx: any,
    options?: { allowNegative?: boolean }
  ): Promise<StoredTransaction> {
    return saveTransactionWithAtomicStockDeduction(this.db, tx, options);
  }

  async getTransactions(limit?: number): Promise<any[]> {
    return getTransactions(this.db, limit);
  }

  async getTransactionById(id: string): Promise<any | null> {
    return getTransactionById(this.db, id);
  }

  async createPurchase(data: any): Promise<Purchase> {
    return createPurchase(this.db, data);
  }

  async getPurchases(options?: any): Promise<Purchase[]> {
    return getPurchases(this.db, options);
  }

  async createExpense(data: any): Promise<Expense> {
    return createExpense(this.db, data);
  }

  async getExpenses(options?: any): Promise<Expense[]> {
    return getExpenses(this.db, options);
  }

  async deleteExpense(id: string): Promise<boolean> {
    return deleteExpense(this.db, id);
  }

  async getStockMovements(options?: any): Promise<StockMovement[]> {
    return getStockMovements(this.db, options);
  }

  async getReorderList(): Promise<ReorderItem[]> {
    return getReorderList(this.db);
  }

  async getMonthlyAnalytics(month: string): Promise<MonthlyAnalytics> {
    return getMonthlyAnalytics(this.db, month);
  }

  close(): void {
    try {
      this.db.close();
    } catch { }
  }
}

import { TursoDatabaseAdapter } from './db-turso';
export { TursoDatabaseAdapter };

export function getDatabaseAdapter(options?: {
  tursoUrl?: string;
  tursoAuthToken?: string;
  sqlitePath?: string;
}): DatabaseAdapter {
  const tursoUrl = options?.tursoUrl || process.env.TURSO_DATABASE_URL;
  const tursoAuthToken = options?.tursoAuthToken || process.env.TURSO_AUTH_TOKEN;

  if (tursoUrl) {
    return new TursoDatabaseAdapter({ url: tursoUrl, authToken: tursoAuthToken });
  }

  return new SqliteDatabaseAdapter(options?.sqlitePath);
}
