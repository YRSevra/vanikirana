import { createClient, Client, Transaction } from '@libsql/client';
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
import { DatabaseAdapter, StoredTransaction } from './db-adapter';
import { normalizeProductQuantity } from '../shared/units';
import { roundHalfUpPaise } from '../shared/billing';

export interface TursoAdapterConfig {
  url: string;
  authToken?: string;
  client?: Client;
}

function mapProductRow(r: any): Product {
  let aliases: string[] = [];
  try {
    aliases = typeof r.aliases === 'string' ? JSON.parse(r.aliases) : (r.aliases || []);
  } catch {
    aliases = [r.name?.toLowerCase() || ''];
  }

  let allowedUnits: string[] = [];
  try {
    allowedUnits = typeof r.allowedUnits === 'string' ? JSON.parse(r.allowedUnits) : (r.allowedUnits || [r.baseUnit]);
  } catch {
    allowedUnits = [r.baseUnit || 'packet'];
  }

  return {
    id: String(r.id),
    name: String(r.name),
    aliases,
    baseUnit: r.baseUnit,
    pricePaise: Number(r.pricePaise),
    purchasePricePaise: r.purchasePricePaise != null ? Number(r.purchasePricePaise) : Math.round(Number(r.pricePaise) * 0.8),
    category: r.category || 'Grocery',
    allowedUnits: allowedUnits as any,
    densityKgPerL: r.densityKgPerL != null ? Number(r.densityKgPerL) : undefined,
    barcode: r.barcode ? String(r.barcode) : undefined,
    stockQtyMilli: r.stockQtyMilli != null ? Number(r.stockQtyMilli) : 50000,
    lowStockThreshold: r.lowStockThreshold != null ? Number(r.lowStockThreshold) : 10000,
    supplierName: r.supplierName ? String(r.supplierName) : undefined,
    lastPurchaseDate: r.lastPurchaseDate ? String(r.lastPurchaseDate) : undefined,
  };
}

export class TursoDatabaseAdapter implements DatabaseAdapter {
  public kind = 'turso' as const;
  public client: Client;
  private initialized = false;

  constructor(config: TursoAdapterConfig) {
    if (config.client) {
      this.client = config.client;
    } else {
      this.client = createClient({
        url: config.url,
        authToken: config.authToken,
      });
    }
  }

  async init(): Promise<void> {
    if (this.initialized) return;

    // 1. Create tables
    await this.client.execute(`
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
      )
    `);

    await this.client.execute(`
      CREATE TABLE IF NOT EXISTS transactions (
        id TEXT PRIMARY KEY,
        transcript TEXT NOT NULL,
        language TEXT NOT NULL,
        totalPaise INTEGER NOT NULL,
        itemCount INTEGER NOT NULL,
        lines TEXT NOT NULL,
        createdAt TEXT NOT NULL
      )
    `);

    await this.client.execute(`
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
      )
    `);

    await this.client.execute(`
      CREATE TABLE IF NOT EXISTS expenses (
        id TEXT PRIMARY KEY,
        amountPaise INTEGER NOT NULL,
        category TEXT NOT NULL,
        expenseDate TEXT NOT NULL,
        description TEXT NOT NULL,
        paymentMethod TEXT DEFAULT 'cash',
        createdAt TEXT NOT NULL
      )
    `);

    await this.client.execute(`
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
      )
    `);

    // 2. Safe migrations for existing databases
    const migrations = [
      `ALTER TABLE products ADD COLUMN barcode TEXT;`,
      `ALTER TABLE products ADD COLUMN stockQtyMilli INTEGER DEFAULT 50000;`,
      `ALTER TABLE products ADD COLUMN lowStockThreshold INTEGER DEFAULT 10000;`,
      `ALTER TABLE products ADD COLUMN purchasePricePaise INTEGER DEFAULT 0;`,
      `ALTER TABLE products ADD COLUMN category TEXT DEFAULT 'Grocery';`,
      `ALTER TABLE products ADD COLUMN supplierName TEXT DEFAULT '';`,
      `ALTER TABLE products ADD COLUMN lastPurchaseDate TEXT;`,
    ];
    for (const sql of migrations) {
      try {
        await this.client.execute(sql);
      } catch {}
    }

    // 3. Create indexes
    const indexes = [
      `CREATE INDEX IF NOT EXISTS idx_products_barcode ON products(barcode);`,
      `CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);`,
      `CREATE INDEX IF NOT EXISTS idx_purchases_date ON purchases(purchaseDate);`,
      `CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(expenseDate);`,
      `CREATE INDEX IF NOT EXISTS idx_transactions_created ON transactions(createdAt);`,
      `CREATE INDEX IF NOT EXISTS idx_stock_movements_prod ON stock_movements(productId);`,
    ];
    for (const sql of indexes) {
      try {
        await this.client.execute(sql);
      } catch {}
    }

    // 4. Seed products if table is empty
    const countRes = await this.client.execute('SELECT COUNT(*) as count FROM products');
    const count = Number(countRes.rows[0]?.count ?? 0);

    if (count === 0) {
      const now = new Date().toISOString();
      const insertStatements = SEED_PRODUCTS.map((p) => ({
        sql: `
          INSERT INTO products (
            id, name, aliases, baseUnit, pricePaise, purchasePricePaise, category,
            allowedUnits, densityKgPerL, barcode, stockQtyMilli, lowStockThreshold,
            supplierName, lastPurchaseDate, updatedAt
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        args: [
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
          now,
        ],
      }));

      // Execute in chunks of 20 to avoid large payload limits
      const chunkSize = 20;
      for (let i = 0; i < insertStatements.length; i += chunkSize) {
        const chunk = insertStatements.slice(i, i + chunkSize);
        await this.client.batch(chunk, 'write');
      }
    }

    this.initialized = true;
  }

  async getAllProducts(): Promise<Product[]> {
    await this.init();
    const res = await this.client.execute('SELECT * FROM products ORDER BY name ASC');
    return res.rows.map(mapProductRow);
  }

  async getProductById(id: string): Promise<Product | null> {
    await this.init();
    const res = await this.client.execute({
      sql: 'SELECT * FROM products WHERE id = ?',
      args: [id],
    });
    if (!res.rows[0]) return null;
    return mapProductRow(res.rows[0]);
  }

  async getProductByBarcode(barcode: string): Promise<Product | null> {
    await this.init();
    const clean = barcode.trim().toLowerCase();
    const res = await this.client.execute({
      sql: 'SELECT * FROM products WHERE barcode = ? OR LOWER(id) = ?',
      args: [barcode.trim(), clean],
    });
    if (!res.rows[0]) return null;
    return mapProductRow(res.rows[0]);
  }

  async createProduct(p: Product): Promise<Product> {
    await this.init();
    const now = new Date().toISOString();
    await this.client.execute({
      sql: `
        INSERT INTO products (
          id, name, aliases, baseUnit, pricePaise, purchasePricePaise, category,
          allowedUnits, densityKgPerL, barcode, stockQtyMilli, lowStockThreshold,
          supplierName, lastPurchaseDate, updatedAt
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      args: [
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
        now,
      ],
    });
    return p;
  }

  async updateProduct(id: string, updates: Partial<Product>): Promise<Product | null> {
    await this.init();
    const existing = await this.getProductById(id);
    if (!existing) return null;

    const updated: Product = {
      ...existing,
      ...updates,
      id: existing.id, // prevent changing ID
    };

    const now = new Date().toISOString();
    await this.client.execute({
      sql: `
        UPDATE products SET
          name = ?,
          aliases = ?,
          baseUnit = ?,
          pricePaise = ?,
          purchasePricePaise = ?,
          category = ?,
          allowedUnits = ?,
          densityKgPerL = ?,
          barcode = ?,
          stockQtyMilli = ?,
          lowStockThreshold = ?,
          supplierName = ?,
          lastPurchaseDate = ?,
          updatedAt = ?
        WHERE id = ?
      `,
      args: [
        updated.name,
        JSON.stringify(updated.aliases),
        updated.baseUnit,
        updated.pricePaise,
        updated.purchasePricePaise ?? Math.round(updated.pricePaise * 0.8),
        updated.category ?? 'Grocery',
        JSON.stringify(updated.allowedUnits),
        updated.densityKgPerL ?? null,
        updated.barcode ?? null,
        updated.stockQtyMilli ?? 50000,
        updated.lowStockThreshold ?? 10000,
        updated.supplierName ?? '',
        updated.lastPurchaseDate ?? now.substring(0, 10),
        now,
        id,
      ],
    });

    return updated;
  }

  async deleteProduct(id: string): Promise<boolean> {
    await this.init();
    const res = await this.client.execute({
      sql: 'DELETE FROM products WHERE id = ?',
      args: [id],
    });
    return res.rowsAffected > 0;
  }

  async reduceProductStock(items: { productId: string; qtyMilli: number }[], allowNegative = false): Promise<void> {
    await this.init();
    const tx = await this.client.transaction('write');
    try {
      for (const item of items) {
        if (!allowNegative) {
          const rowRes = await tx.execute({
            sql: 'SELECT stockQtyMilli FROM products WHERE id = ?',
            args: [item.productId],
          });
          const current = Number(rowRes.rows[0]?.stockQtyMilli ?? 0);
          if (current < item.qtyMilli) {
            await tx.execute({
              sql: 'UPDATE products SET stockQtyMilli = 0 WHERE id = ?',
              args: [item.productId],
            });
            continue;
          }
        }
        await tx.execute({
          sql: 'UPDATE products SET stockQtyMilli = stockQtyMilli - ? WHERE id = ?',
          args: [item.qtyMilli, item.productId],
        });
      }
      await tx.commit();
    } catch (err) {
      await tx.rollback();
      throw err;
    }
  }

  async updateProductPrice(id: string, pricePaise: number): Promise<Product | null> {
    return this.updateProduct(id, { pricePaise });
  }

  async saveTransactionWithAtomicStockDeduction(
    tx: {
      id: string;
      transcript: string;
      language: string;
      totalPaise: number;
      itemCount: number;
      lines: BillLine[];
    },
    options: { allowNegative?: boolean } = {}
  ): Promise<StoredTransaction> {
    await this.init();
    const transaction = await this.client.transaction('write');

    try {
      // 1. Idempotency check: Ensure transaction ID is not duplicate to prevent double deduction
      const existing = await transaction.execute({
        sql: 'SELECT id FROM transactions WHERE id = ?',
        args: [tx.id],
      });
      if (existing.rows.length > 0) {
        throw new Error(`Duplicate transaction: ${tx.id} has already been saved.`);
      }

      const now = new Date().toISOString();

      // 2. Process and deduct stock for each line item
      for (const line of tx.lines) {
        const prodRes = await transaction.execute({
          sql: 'SELECT * FROM products WHERE id = ?',
          args: [line.productId],
        });
        const prodRow = prodRes.rows[0];
        if (!prodRow) {
          throw new Error(`Product not found during checkout: ${line.productId}`);
        }

        const beforeStock = Number(prodRow.stockQtyMilli ?? 0);
        const soldQty = line.qtyMilli;

        if (!options.allowNegative && beforeStock < soldQty) {
          throw new Error(
            `Insufficient stock for ${prodRow.name}: available ${beforeStock / 1000} ${prodRow.baseUnit}, requested ${soldQty / 1000} ${prodRow.baseUnit}`
          );
        }

        const afterStock = beforeStock - soldQty;

        await transaction.execute({
          sql: 'UPDATE products SET stockQtyMilli = ? WHERE id = ?',
          args: [afterStock, line.productId],
        });

        const movId = `sm_sale_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        await transaction.execute({
          sql: `
            INSERT INTO stock_movements (id, productId, productName, changeQtyMilli, type, referenceId, beforeStockMilli, afterStockMilli, createdAt)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `,
          args: [
            movId,
            String(prodRow.id),
            String(prodRow.name),
            -soldQty,
            'sale',
            tx.id,
            beforeStock,
            afterStock,
            now,
          ],
        });
      }

      // 3. Save the transaction record permanently
      await transaction.execute({
        sql: `
          INSERT INTO transactions (id, transcript, language, totalPaise, itemCount, lines, createdAt)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `,
        args: [
          tx.id,
          tx.transcript,
          tx.language,
          tx.totalPaise,
          tx.itemCount,
          JSON.stringify(tx.lines),
          now,
        ],
      });

      await transaction.commit();

      return {
        id: tx.id,
        transcript: tx.transcript,
        language: tx.language,
        totalPaise: tx.totalPaise,
        itemCount: tx.itemCount,
        lines: JSON.stringify(tx.lines),
        createdAt: now,
      };
    } catch (err) {
      await transaction.rollback();
      throw err;
    }
  }

  async saveTransaction(tx: {
    id: string;
    transcript: string;
    language: string;
    totalPaise: number;
    itemCount: number;
    lines: any[];
  }): Promise<StoredTransaction> {
    return this.saveTransactionWithAtomicStockDeduction(tx as any);
  }

  async getTransactions(limit = 50): Promise<any[]> {
    await this.init();
    const safeLimit = Math.min(Math.max(1, limit), 200);
    const res = await this.client.execute({
      sql: 'SELECT * FROM transactions ORDER BY createdAt DESC, rowid DESC LIMIT ?',
      args: [safeLimit],
    });
    return res.rows.map((r) => ({
      id: String(r.id),
      transcript: String(r.transcript),
      language: String(r.language),
      totalPaise: Number(r.totalPaise),
      itemCount: Number(r.itemCount),
      lines: typeof r.lines === 'string' ? JSON.parse(r.lines) : r.lines,
      createdAt: String(r.createdAt),
    }));
  }

  async getTransactionById(id: string): Promise<any | null> {
    await this.init();
    const res = await this.client.execute({
      sql: 'SELECT * FROM transactions WHERE id = ?',
      args: [id],
    });
    const r = res.rows[0];
    if (!r) return null;
    return {
      id: String(r.id),
      transcript: String(r.transcript),
      language: String(r.language),
      totalPaise: Number(r.totalPaise),
      itemCount: Number(r.itemCount),
      lines: typeof r.lines === 'string' ? JSON.parse(r.lines) : r.lines,
      createdAt: String(r.createdAt),
    };
  }

  async createPurchase(data: {
    productId: string;
    qtyMilli: number;
    unit?: string;
    purchasePricePaise: number;
    supplierName?: string;
    purchaseDate: string;
    notes?: string;
  }): Promise<Purchase> {
    await this.init();
    if (data.qtyMilli <= 0 || !Number.isInteger(data.qtyMilli)) {
      throw new Error('Quantity received must be a positive integer in milli-units');
    }
    if (data.purchasePricePaise < 0 || !Number.isInteger(data.purchasePricePaise)) {
      throw new Error('Purchase price must be a non-negative integer in paise');
    }

    const tx = await this.client.transaction('write');

    try {
      const prodRes = await tx.execute({
        sql: 'SELECT * FROM products WHERE id = ?',
        args: [data.productId],
      });
      const prodRow = prodRes.rows[0];
      if (!prodRow) {
        throw new Error(`Product not found: ${data.productId}`);
      }

      const prod = mapProductRow(prodRow);
      const requestedUnit = (data.unit as any) || prod.baseUnit;
      const norm = normalizeProductQuantity(data.qtyMilli, requestedUnit, prod);
      if (norm.error) {
        throw new Error(`Invalid purchase quantity/unit: ${norm.error}`);
      }

      const baseQtyMilli = norm.baseQtyMilli;
      const beforeStock = Number(prodRow.stockQtyMilli ?? 0);
      const afterStock = beforeStock + baseQtyMilli;

      const existingCost = prodRow.purchasePricePaise != null
        ? Number(prodRow.purchasePricePaise)
        : Math.round(Number(prodRow.pricePaise) * 0.8);

      let weightedCostPaise = data.purchasePricePaise;
      if (beforeStock > 0 && afterStock > 0) {
        const totalCostValue = (BigInt(beforeStock) * BigInt(existingCost)) + (BigInt(baseQtyMilli) * BigInt(data.purchasePricePaise));
        weightedCostPaise = Number((totalCostValue + BigInt(afterStock) / 2n) / BigInt(afterStock));
      }

      const totalCostPaise = roundHalfUpPaise(baseQtyMilli, data.purchasePricePaise);
      const now = new Date().toISOString();
      const purchaseId = `po_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

      await tx.execute({
        sql: `
          UPDATE products SET
            stockQtyMilli = ?,
            purchasePricePaise = ?,
            lastPurchaseDate = ?,
            supplierName = COALESCE(NULLIF(?, ''), supplierName),
            updatedAt = ?
          WHERE id = ?
        `,
        args: [
          afterStock,
          weightedCostPaise,
          data.purchaseDate || now.substring(0, 10),
          data.supplierName || '',
          now,
          String(prodRow.id),
        ],
      });

      await tx.execute({
        sql: `
          INSERT INTO purchases (id, productId, productName, qtyMilli, unit, purchasePricePaise, totalCostPaise, supplierName, purchaseDate, notes, createdAt)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        args: [
          purchaseId,
          String(prodRow.id),
          String(prodRow.name),
          baseQtyMilli,
          String(prod.baseUnit),
          data.purchasePricePaise,
          totalCostPaise,
          data.supplierName || String(prodRow.supplierName || ''),
          data.purchaseDate || now.substring(0, 10),
          data.notes || '',
          now,
        ],
      });

      const movId = `sm_po_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      await tx.execute({
        sql: `
          INSERT INTO stock_movements (id, productId, productName, changeQtyMilli, type, referenceId, beforeStockMilli, afterStockMilli, createdAt)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        args: [
          movId,
          String(prodRow.id),
          String(prodRow.name),
          baseQtyMilli,
          'purchase',
          purchaseId,
          beforeStock,
          afterStock,
          now,
        ],
      });

      await tx.commit();

      return {
        id: purchaseId,
        productId: String(prodRow.id),
        productName: String(prodRow.name),
        qtyMilli: baseQtyMilli,
        unit: prod.baseUnit,
        purchasePricePaise: data.purchasePricePaise,
        totalCostPaise,
        supplierName: data.supplierName || (prodRow.supplierName ? String(prodRow.supplierName) : undefined),
        purchaseDate: data.purchaseDate || now.substring(0, 10),
        notes: data.notes,
        createdAt: now,
      };
    } catch (err) {
      await tx.rollback();
      throw err;
    }
  }

  async getPurchases(options: { limit?: number; month?: string; productId?: string } = {}): Promise<Purchase[]> {
    await this.init();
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

    const res = await this.client.execute({ sql: query, args: params });
    return res.rows.map((r) => ({
      id: String(r.id),
      productId: String(r.productId),
      productName: String(r.productName),
      qtyMilli: Number(r.qtyMilli),
      unit: r.unit as any,
      purchasePricePaise: Number(r.purchasePricePaise),
      totalCostPaise: Number(r.totalCostPaise),
      supplierName: r.supplierName ? String(r.supplierName) : undefined,
      purchaseDate: String(r.purchaseDate),
      notes: r.notes ? String(r.notes) : undefined,
      createdAt: String(r.createdAt),
    }));
  }

  async createExpense(data: {
    amountPaise: number;
    category: ExpenseCategory;
    expenseDate: string;
    description: string;
    paymentMethod?: 'cash' | 'upi' | 'bank_transfer' | 'other';
  }): Promise<Expense> {
    await this.init();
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

    await this.client.execute({
      sql: `
        INSERT INTO expenses (id, amountPaise, category, expenseDate, description, paymentMethod, createdAt)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `,
      args: [
        id,
        data.amountPaise,
        data.category,
        date,
        data.description.trim(),
        paymentMethod,
        now,
      ],
    });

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

  async getExpenses(options: { month?: string; category?: string; limit?: number } = {}): Promise<Expense[]> {
    await this.init();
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

    const res = await this.client.execute({ sql: query, args: params });
    return res.rows.map((r) => ({
      id: String(r.id),
      amountPaise: Number(r.amountPaise),
      category: r.category as ExpenseCategory,
      expenseDate: String(r.expenseDate),
      description: String(r.description),
      paymentMethod: r.paymentMethod as any,
      createdAt: String(r.createdAt),
    }));
  }

  async deleteExpense(id: string): Promise<boolean> {
    await this.init();
    const res = await this.client.execute({
      sql: 'DELETE FROM expenses WHERE id = ?',
      args: [id],
    });
    return res.rowsAffected > 0;
  }

  async getStockMovements(options: { productId?: string; limit?: number } = {}): Promise<StockMovement[]> {
    await this.init();
    let query = 'SELECT * FROM stock_movements WHERE 1=1';
    const params: any[] = [];

    if (options.productId) {
      query += ' AND productId = ?';
      params.push(options.productId);
    }

    query += ' ORDER BY createdAt DESC LIMIT ?';
    params.push(options.limit || 100);

    const res = await this.client.execute({ sql: query, args: params });
    return res.rows.map((r) => ({
      id: String(r.id),
      productId: String(r.productId),
      productName: String(r.productName),
      changeQtyMilli: Number(r.changeQtyMilli),
      type: r.type as any,
      referenceId: r.referenceId ? String(r.referenceId) : undefined,
      beforeStockMilli: Number(r.beforeStockMilli),
      afterStockMilli: Number(r.afterStockMilli),
      createdAt: String(r.createdAt),
    }));
  }

  async getReorderList(): Promise<ReorderItem[]> {
    await this.init();
    const res = await this.client.execute(`
      SELECT * FROM products
      WHERE stockQtyMilli <= lowStockThreshold
      ORDER BY stockQtyMilli ASC, name ASC
    `);

    return res.rows.map((r) => {
      const currentStock = Number(r.stockQtyMilli ?? 0);
      const threshold = Number(r.lowStockThreshold ?? 10000);
      const targetStock = threshold * 2;
      const suggested = Math.max(threshold, targetStock - Math.max(0, currentStock));
      const costPaise = r.purchasePricePaise != null
        ? Number(r.purchasePricePaise)
        : Math.round(Number(r.pricePaise) * 0.8);
      const estimatedCostPaise = Math.round((suggested / 1000) * costPaise);

      return {
        productId: String(r.id),
        productName: String(r.name),
        category: r.category ? String(r.category) : 'Grocery',
        currentStockQtyMilli: currentStock,
        lowStockThreshold: threshold,
        suggestedQtyMilli: suggested,
        unit: r.baseUnit as any,
        purchasePricePaise: costPaise,
        estimatedCostPaise,
        supplierName: r.supplierName ? String(r.supplierName) : undefined,
      };
    });
  }

  async getMonthlyAnalytics(month: string): Promise<MonthlyAnalytics> {
    await this.init();
    const monthPrefix = month.trim();

    // 1. Fetch transactions for the month
    const txRes = await this.client.execute({
      sql: `
        SELECT * FROM transactions
        WHERE createdAt LIKE ?
        ORDER BY createdAt ASC
      `,
      args: [`${monthPrefix}%`],
    });

    let salesRevenuePaise = 0;
    let cogsPaise = 0;
    const productSalesMap = new Map<string, { name: string; qtyMilli: number; unit: string; revenuePaise: number; profitPaise: number }>();

    // Product cost cache
    const allProducts = await this.getAllProducts();
    const productCostMap = new Map<string, number>();
    for (const p of allProducts) {
      productCostMap.set(p.id, p.purchasePricePaise ?? Math.round(p.pricePaise * 0.8));
    }

    for (const row of txRes.rows) {
      const totalPaise = Number(row.totalPaise);
      salesRevenuePaise += totalPaise;
      const lines: BillLine[] = typeof row.lines === 'string' ? JSON.parse(row.lines) : row.lines;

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

    const grossProfitPaise = salesRevenuePaise - cogsPaise;

    // 2. Fetch Operating Expenses for the month
    const expRes = await this.client.execute({
      sql: `
        SELECT * FROM expenses
        WHERE expenseDate LIKE ?
      `,
      args: [`${monthPrefix}%`],
    });

    let operatingExpensesPaise = 0;
    const expenseCatMap = new Map<ExpenseCategory, { amountPaise: number; count: number }>();

    for (const row of expRes.rows) {
      const amount = Number(row.amountPaise);
      operatingExpensesPaise += amount;
      const cat = row.category as ExpenseCategory;
      const current = expenseCatMap.get(cat) || { amountPaise: 0, count: 0 };
      current.amountPaise += amount;
      current.count += 1;
      expenseCatMap.set(cat, current);
    }

    const netProfitPaise = grossProfitPaise - operatingExpensesPaise;

    // 3. Total Purchase Value for the month
    const poRes = await this.client.execute({
      sql: `
        SELECT SUM(totalCostPaise) as total FROM purchases
        WHERE purchaseDate LIKE ?
      `,
      args: [`${monthPrefix}%`],
    });
    const purchaseValuePaise = Number(poRes.rows[0]?.total ?? 0);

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
      transactionCount: txRes.rows.length,
      lowStockCount,
      outOfStockCount,
      topSellingProducts,
      expenseBreakdown,
    };
  }

  close(): void {
    try {
      this.client.close();
    } catch {}
  }
}
