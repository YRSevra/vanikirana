import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import Database from 'better-sqlite3';
import { DatabaseAdapter } from './db-adapter';
import { SqliteDatabaseAdapter } from './db';
import { roundHalfUpPaise } from '../shared/billing';
import { parseOrder } from '../shared/parser';
import { BillLine, ExpenseCategory, Unit } from '../shared/types';
import { generateInvoicePdf } from '../shared/pdf';
import { normalizeProductQuantity } from '../shared/units';

function getConfiguredAccessCode(): string {
  return (process.env.STORE_ACCESS_CODE || '').trim();
}

function isValidAccessCode(provided: string, expected: string): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function extractProvidedAccessCode(req: Request): string {
  const headerCode = req.headers['x-store-access-code'];
  if (typeof headerCode === 'string' && headerCode.trim()) {
    return headerCode.trim();
  }
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && /^Bearer\s+/i.test(authHeader)) {
    return authHeader.replace(/^Bearer\s+/i, '').trim();
  }
  return '';
}

export function createRouter(db: Database.Database | DatabaseAdapter): Router {
  const router = Router();
  const adapter: DatabaseAdapter = (db as any).kind
    ? (db as DatabaseAdapter)
    : new SqliteDatabaseAdapter(db as Database.Database);

  // Store Access Guard startup warning if running open
  if (!getConfiguredAccessCode()) {
    console.warn('[SECURITY WARNING] RUNNING IN OPEN DEMO MODE - MUTATIONS UNPROTECTED');
  }

  // Optional Maintenance Mode Middleware
  router.use((req: Request, res: Response, next) => {
    if (process.env.MAINTENANCE_MODE === 'true') {
      if (req.path === '/health') {
        return res.json({ ok: true, maintenance: true, database: adapter.kind });
      }
      if (['POST', 'PUT', 'DELETE', 'PATCH'].includes(req.method)) {
        return res.status(503).json({
          error: 'Maintenance Mode',
          message: 'VaniKirana is currently in maintenance mode. Store records are preserved safely.',
        });
      }
    }
    next();
  });

  // GET /api/health
  router.get('/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // GET /api/auth/status (Safe read-only status check; never reveals credentials)
  router.get('/auth/status', (req: Request, res: Response) => {
    const storeAccessCode = getConfiguredAccessCode();
    const isDemoEnv = process.env.PUBLIC_DEMO_MODE === 'true';

    if (!storeAccessCode) {
      return res.json({
        requiresAccessCode: false,
        authorized: true,
        demoMode: true,
      });
    }

    const providedCode = extractProvidedAccessCode(req);
    return res.json({
      requiresAccessCode: true,
      authorized: isValidAccessCode(providedCode, storeAccessCode),
      demoMode: isDemoEnv,
    });
  });

  // POST /api/auth/verify (Validates user-entered store access code via body or header)
  router.post('/auth/verify', (req: Request, res: Response) => {
    const storeAccessCode = getConfiguredAccessCode();
    const isDemoEnv = process.env.PUBLIC_DEMO_MODE === 'true';

    if (!storeAccessCode) {
      return res.json({
        ok: true,
        requiresAccessCode: false,
        authorized: true,
        demoMode: true,
      });
    }

    const bodyCode = typeof req.body?.accessCode === 'string' ? req.body.accessCode.trim() : '';
    const providedCode = bodyCode || extractProvidedAccessCode(req);

    if (isValidAccessCode(providedCode, storeAccessCode)) {
      return res.json({
        ok: true,
        requiresAccessCode: true,
        authorized: true,
        demoMode: isDemoEnv,
      });
    }

    return res.status(401).json({
      ok: false,
      error: 'Unauthorized',
      message: 'Invalid store access code. Please verify and try again.',
    });
  });

  // Store Access Guard Middleware (protects all subsequent mutating endpoints)
  router.use((req: Request, res: Response, next) => {
    const storeAccessCode = getConfiguredAccessCode();
    if (storeAccessCode && ['POST', 'PUT', 'DELETE', 'PATCH'].includes(req.method)) {
      const providedCode = extractProvidedAccessCode(req);
      if (!isValidAccessCode(providedCode, storeAccessCode)) {
        return res.status(401).json({
          error: 'Unauthorized',
          message: 'Valid store access code required for mutating operations',
        });
      }
    }
    next();
  });

  // GET /api/products
  router.get('/products', async (_req: Request, res: Response) => {
    try {
      const products = await adapter.getAllProducts();
      res.json(products);
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to retrieve products', message: err.message });
    }
  });

  // GET /api/products/barcode/:barcode
  router.get('/products/barcode/:barcode', async (req: Request, res: Response) => {
    try {
      const barcode = req.params.barcode as string;
      const product = await adapter.getProductByBarcode(barcode);
      if (!product) {
        return res.status(404).json({
          error: 'Product not found',
          message: `No product found with barcode '${barcode}'`,
        });
      }
      res.json(product);
    } catch (err: any) {
      res.status(500).json({ error: 'Barcode lookup failed', message: err.message });
    }
  });

  // POST /api/products (Add new product)
  router.post('/products', async (req: Request, res: Response) => {
    try {
      const {
        name,
        baseUnit,
        pricePaise,
        purchasePricePaise,
        category,
        allowedUnits,
        barcode,
        stockQtyMilli,
        lowStockThreshold,
        supplierName,
        lastPurchaseDate,
        aliases,
        densityKgPerL,
      } = req.body;

      if (!name || typeof name !== 'string') {
        return res.status(400).json({ error: 'Invalid name', message: 'Product name is required' });
      }
      if (typeof pricePaise !== 'number' || !Number.isInteger(pricePaise) || pricePaise < 0) {
        return res.status(400).json({ error: 'Invalid pricePaise', message: 'pricePaise must be a non-negative integer' });
      }

      const id = req.body.id || `p-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Math.random().toString(36).substring(2, 6)}`;
      const created = await adapter.createProduct({
        id,
        name,
        aliases: aliases || [name.toLowerCase()],
        baseUnit: baseUnit || 'packet',
        pricePaise,
        purchasePricePaise: typeof purchasePricePaise === 'number' ? purchasePricePaise : Math.round(pricePaise * 0.8),
        category: category || 'Grocery',
        allowedUnits: allowedUnits || [baseUnit || 'packet'],
        densityKgPerL,
        barcode: barcode ? String(barcode).trim() : undefined,
        stockQtyMilli: stockQtyMilli ?? 50000,
        lowStockThreshold: lowStockThreshold ?? 10000,
        supplierName: supplierName ? String(supplierName).trim() : undefined,
        lastPurchaseDate: lastPurchaseDate || undefined,
      });

      res.status(201).json(created);
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to create product', message: err.message });
    }
  });

  // PUT /api/products/:id (Update product details, prices, or stock)
  router.put('/products/:id', async (req: Request, res: Response) => {
    const id = req.params.id as string;
    const {
      pricePaise,
      purchasePricePaise,
      category,
      stockQtyMilli,
      name,
      barcode,
      lowStockThreshold,
      allowedUnits,
      baseUnit,
      aliases,
      supplierName,
      lastPurchaseDate,
      densityKgPerL,
    } = req.body;

    if (pricePaise !== undefined && (typeof pricePaise !== 'number' || !Number.isInteger(pricePaise) || pricePaise < 0)) {
      return res.status(400).json({
        error: 'Invalid pricePaise',
        message: 'pricePaise must be a non-negative integer representing paise',
      });
    }

    if (purchasePricePaise !== undefined && (typeof purchasePricePaise !== 'number' || !Number.isInteger(purchasePricePaise) || purchasePricePaise < 0)) {
      return res.status(400).json({
        error: 'Invalid purchasePricePaise',
        message: 'purchasePricePaise must be a non-negative integer representing paise',
      });
    }

    try {
      const updated = await adapter.updateProduct(id, {
        ...(pricePaise !== undefined ? { pricePaise } : {}),
        ...(purchasePricePaise !== undefined ? { purchasePricePaise } : {}),
        ...(category !== undefined ? { category } : {}),
        ...(stockQtyMilli !== undefined ? { stockQtyMilli } : {}),
        ...(name !== undefined ? { name } : {}),
        ...(barcode !== undefined ? { barcode } : {}),
        ...(lowStockThreshold !== undefined ? { lowStockThreshold } : {}),
        ...(allowedUnits !== undefined ? { allowedUnits } : {}),
        ...(baseUnit !== undefined ? { baseUnit } : {}),
        ...(aliases !== undefined ? { aliases } : {}),
        ...(supplierName !== undefined ? { supplierName } : {}),
        ...(lastPurchaseDate !== undefined ? { lastPurchaseDate } : {}),
        ...(densityKgPerL !== undefined ? { densityKgPerL } : {}),
      });

      if (!updated) {
        return res.status(404).json({ error: 'Product not found', message: `No product with id '${id}'` });
      }
      res.json(updated);
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to update product', message: err.message });
    }
  });

  // DELETE /api/products/:id (Delete product)
  router.delete('/products/:id', async (req: Request, res: Response) => {
    const id = req.params.id as string;
    try {
      const deleted = await adapter.deleteProduct(id);
      if (!deleted) {
        return res.status(404).json({ error: 'Product not found', message: `No product with id '${id}'` });
      }
      res.json({ ok: true, id });
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to delete product', message: err.message });
    }
  });

  // POST /api/transactions (Atomic bill save & inventory stock reduction)
  router.post('/transactions', async (req: Request, res: Response) => {
    const { lines, language, transcript, id: requestedId, allowNegative } = req.body;

    // Basic body validations
    if (!Array.isArray(lines) || lines.length === 0) {
      return res.status(400).json({
        error: 'Invalid lines',
        message: 'Transaction must contain a non-empty array of lines',
      });
    }

    if (typeof language !== 'string' || !language.trim()) {
      return res.status(400).json({
        error: 'Invalid language',
        message: 'Language must be a non-empty string',
      });
    }

    if (typeof transcript !== 'string') {
      return res.status(400).json({
        error: 'Invalid transcript',
        message: 'Transcript must be a string',
      });
    }

    // Recompute totals server-side using current database prices
    const verifiedLines: BillLine[] = [];
    let serverTotalPaise = 0;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      if (!line.productId || typeof line.productId !== 'string') {
        return res.status(400).json({
          error: 'Invalid line item',
          message: `Line ${i + 1}: Missing or invalid productId`,
        });
      }

      const product = await adapter.getProductById(line.productId);
      if (!product) {
        return res.status(400).json({
          error: 'Product not found',
          message: `Line ${i + 1}: Product '${line.productId}' does not exist in database`,
        });
      }

      const qtyMilli = Number(line.qtyMilli);
      if (!Number.isInteger(qtyMilli) || qtyMilli <= 0) {
        return res.status(400).json({
          error: 'Invalid quantity',
          message: `Line ${i + 1}: qtyMilli must be a positive integer`,
        });
      }

      const unit = line.unit;
      if (!unit || !product.allowedUnits.includes(unit)) {
        return res.status(400).json({
          error: 'Invalid unit',
          message: `Line ${i + 1}: Unit '${unit}' is not allowed for product '${product.name}'`,
        });
      }

      // Canonical server-side unit normalization before price calculation or stock deduction
      const norm = normalizeProductQuantity(qtyMilli, unit, product);
      if (norm.error) {
        return res.status(400).json({
          error: 'Invalid unit conversion',
          message: `Line ${i + 1}: ${norm.error}`,
        });
      }

      // Calculate exact line total using database price with pure integer half-up rounding
      const unitPricePaise = product.pricePaise;
      const lineTotalPaise = roundHalfUpPaise(norm.baseQtyMilli, unitPricePaise);
      const costPricePaise = product.purchasePricePaise ?? Math.round(product.pricePaise * 0.8);

      verifiedLines.push({
        productId: product.id,
        name: product.name,
        qtyMilli: norm.baseQtyMilli,
        unit: norm.baseUnit,
        unitPricePaise,
        costPricePaise,
        lineTotalPaise,
      });

      serverTotalPaise += lineTotalPaise;
    }

    const txId = requestedId || `tx_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

    try {
      const saved = await adapter.saveTransactionWithAtomicStockDeduction(
        {
          id: txId,
          transcript,
          language,
          totalPaise: serverTotalPaise,
          itemCount: verifiedLines.length,
          lines: verifiedLines,
        },
        { allowNegative: false }
      );

      res.status(201).json({
        ok: true,
        transaction: {
          ...saved,
          lines: verifiedLines,
        },
      });
    } catch (err: any) {
      if (err.message && err.message.includes('Insufficient stock')) {
        return res.status(400).json({ error: 'Insufficient stock', message: err.message });
      }
      if (err.message && err.message.includes('Duplicate transaction')) {
        return res.status(409).json({ error: 'Duplicate transaction', message: err.message });
      }
      res.status(500).json({ error: 'Failed to save transaction', message: err.message });
    }
  });

  // GET /api/transactions
  router.get('/transactions', async (req: Request, res: Response) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 50;
      const transactions = await adapter.getTransactions(limit);
      res.json(transactions);
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to retrieve transactions', message: err.message });
    }
  });

  // GET /api/transactions/:id
  router.get('/transactions/:id', async (req: Request, res: Response) => {
    try {
      const tx = await adapter.getTransactionById(req.params.id as string);
      if (!tx) {
        return res.status(404).json({ error: 'Transaction not found', message: `No transaction with id '${req.params.id}'` });
      }
      res.json(tx);
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to retrieve transaction', message: err.message });
    }
  });

  // GET /api/transactions/:id/pdf
  router.get('/transactions/:id/pdf', async (req: Request, res: Response) => {
    try {
      const tx = await adapter.getTransactionById(req.params.id as string);
      if (!tx) {
        return res.status(404).json({ error: 'Transaction not found', message: `No transaction with id '${req.params.id}'` });
      }

      const pdfBytes = generateInvoicePdf({
        id: tx.id,
        createdAt: tx.createdAt,
        language: tx.language,
        transcript: tx.transcript,
        totalPaise: tx.totalPaise,
        itemCount: tx.itemCount,
        lines: tx.lines,
      });

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="VaniKirana_Bill_${tx.id}.pdf"`);
      res.send(Buffer.from(pdfBytes));
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to generate PDF', message: err.message });
    }
  });

  // POST /api/purchases (Record new goods received & increase inventory)
  router.post('/purchases', async (req: Request, res: Response) => {
    try {
      const { productId, qtyMilli, unit, purchasePricePaise, supplierName, purchaseDate, notes } = req.body;

      if (!productId || typeof productId !== 'string') {
        return res.status(400).json({ error: 'Invalid productId', message: 'productId is required' });
      }

      const product = await adapter.getProductById(productId);
      if (!product) {
        return res.status(404).json({ error: 'Product not found', message: `Product '${productId}' not found` });
      }

      const qty = Number(qtyMilli);
      if (!Number.isInteger(qty) || qty <= 0) {
        return res.status(400).json({ error: 'Invalid quantity', message: 'qtyMilli must be a positive integer' });
      }

      const requestedUnit: Unit = (unit as Unit) || product.baseUnit;
      if (!product.allowedUnits.includes(requestedUnit)) {
        return res.status(400).json({
          error: 'Invalid unit',
          message: `Unit '${requestedUnit}' is not allowed for product '${product.name}'`,
        });
      }

      const norm = normalizeProductQuantity(qty, requestedUnit, product);
      if (norm.error) {
        return res.status(400).json({ error: 'Invalid unit conversion', message: norm.error });
      }

      const price = Number(purchasePricePaise);
      if (!Number.isInteger(price) || price < 0) {
        return res.status(400).json({ error: 'Invalid price', message: 'purchasePricePaise must be a non-negative integer' });
      }

      const purchase = await adapter.createPurchase({
        productId,
        qtyMilli: norm.baseQtyMilli,
        unit: norm.baseUnit,
        purchasePricePaise: price,
        supplierName,
        purchaseDate: purchaseDate || new Date().toISOString().substring(0, 10),
        notes,
      });

      res.status(201).json({ ok: true, purchase });
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to record purchase', message: err.message });
    }
  });

  // GET /api/purchases
  router.get('/purchases', async (req: Request, res: Response) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 100;
      const month = req.query.month as string | undefined;
      const productId = req.query.productId as string | undefined;

      if (month && !/^\d{4}-(?:0[1-9]|1[0-2])$/.test(month)) {
        return res.status(400).json({
          error: 'Invalid month format',
          message: 'Month must be in YYYY-MM format (e.g. 2026-11)',
        });
      }

      const purchases = await adapter.getPurchases({ limit, month, productId });
      res.json(purchases);
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to retrieve purchases', message: err.message });
    }
  });

  // POST /api/expenses (Record shop operating expense)
  router.post('/expenses', async (req: Request, res: Response) => {
    try {
      const { amountPaise, category, expenseDate, description, paymentMethod } = req.body;

      const amount = Number(amountPaise);
      if (!Number.isInteger(amount) || amount <= 0) {
        return res.status(400).json({ error: 'Invalid amount', message: 'amountPaise must be a positive integer' });
      }

      const validCategories: ExpenseCategory[] = [
        'rent',
        'salary',
        'electricity',
        'transport',
        'internet_mobile',
        'packaging',
        'maintenance',
        'other',
      ];
      if (!validCategories.includes(category)) {
        return res.status(400).json({ error: 'Invalid category', message: `Category must be one of: ${validCategories.join(', ')}` });
      }

      if (!description || typeof description !== 'string' || !description.trim()) {
        return res.status(400).json({ error: 'Invalid description', message: 'Expense description is required' });
      }

      const expense = await adapter.createExpense({
        amountPaise: amount,
        category,
        expenseDate: expenseDate || new Date().toISOString().substring(0, 10),
        description,
        paymentMethod: paymentMethod || 'cash',
      });

      res.status(201).json({ ok: true, expense });
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to record expense', message: err.message });
    }
  });

  // GET /api/expenses
  router.get('/expenses', async (req: Request, res: Response) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 100;
      const month = req.query.month as string | undefined;
      const category = req.query.category as string | undefined;

      const expenses = await adapter.getExpenses({ limit, month, category });
      res.json(expenses);
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to retrieve expenses', message: err.message });
    }
  });

  // DELETE /api/expenses/:id
  router.delete('/expenses/:id', async (req: Request, res: Response) => {
    try {
      const id = req.params.id as string;
      const deleted = await adapter.deleteExpense(id);
      if (!deleted) {
        return res.status(404).json({ error: 'Expense not found', message: `No expense with id '${id}'` });
      }
      res.json({ ok: true, id });
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to delete expense', message: err.message });
    }
  });

  // GET /api/inventory/reorder (Smart low-stock replenishment reorder list)
  router.get('/inventory/reorder', async (_req: Request, res: Response) => {
    try {
      const reorderList = await adapter.getReorderList();
      res.json(reorderList);
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to retrieve reorder list', message: err.message });
    }
  });

  // GET /api/inventory/movements (Stock movement audit trail)
  router.get('/inventory/movements', async (req: Request, res: Response) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 100;
      const productId = req.query.productId as string | undefined;
      const movements = await adapter.getStockMovements({ limit, productId });
      res.json(movements);
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to retrieve stock movements', message: err.message });
    }
  });

  // GET /api/analytics/monthly (Monthly P&L, COGS, Sales, Expenses, Inventory Value)
  router.get('/analytics/monthly', async (req: Request, res: Response) => {
    try {
      const month = (req.query.month as string) || new Date().toISOString().substring(0, 7);
      if (!/^\d{4}-(?:0[1-9]|1[0-2])$/.test(month)) {
        return res.status(400).json({
          error: 'Invalid month format',
          message: 'Month must be in YYYY-MM format (e.g. 2026-11)',
        });
      }
      const analytics = await adapter.getMonthlyAnalytics(month);
      res.json(analytics);
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to calculate analytics', message: err.message });
    }
  });

  // GET /api/reports/export-csv (Export sales, inventory, expenses, profit-loss)
  router.get('/reports/export-csv', async (req: Request, res: Response) => {
    try {
      const type = (req.query.type as string) || 'sales';
      const month = (req.query.month as string) || new Date().toISOString().substring(0, 7);

      let csv = '';
      let filename = `VaniKirana_${type}_${month}.csv`;

      if (type === 'sales') {
        const txs = (await adapter.getTransactions(500)).filter((t) => t.createdAt.startsWith(month));
        csv = 'Transaction ID,Date & Time,Item Count,Total Amount (₹),Items\n';
        for (const t of txs) {
          const itemSummary = t.lines.map((l: any) => `${l.name} (${l.qtyMilli / 1000} ${l.unit})`).join('; ');
          csv += `"${t.id}","${t.createdAt}",${t.itemCount},${(t.totalPaise / 100).toFixed(2)},"${itemSummary.replace(/"/g, '""')}"\n`;
        }
      } else if (type === 'inventory') {
        const products = await adapter.getAllProducts();
        csv = 'Product ID,Name,Category,Barcode,Base Unit,Selling Price (₹),Purchase Price (₹),Stock Quantity,Min Threshold,Supplier\n';
        for (const p of products) {
          csv += `"${p.id}","${p.name.replace(/"/g, '""')}","${p.category || 'Grocery'}","${p.barcode || ''}","${p.baseUnit}",${(p.pricePaise / 100).toFixed(2)},${((p.purchasePricePaise || 0) / 100).toFixed(2)},${(p.stockQtyMilli ?? 0) / 1000},${(p.lowStockThreshold ?? 0) / 1000},"${(p.supplierName || '').replace(/"/g, '""')}"\n`;
        }
      } else if (type === 'expenses') {
        const expenses = await adapter.getExpenses({ month, limit: 500 });
        csv = 'Expense ID,Date,Category,Description,Payment Method,Amount (₹)\n';
        for (const e of expenses) {
          csv += `"${e.id}","${e.expenseDate}","${e.category}","${e.description.replace(/"/g, '""')}","${e.paymentMethod}",${(e.amountPaise / 100).toFixed(2)}\n`;
        }
      } else if (type === 'profit-loss') {
        const analytics = await adapter.getMonthlyAnalytics(month);
        csv = 'Metric,Value (₹),Notes\n';
        csv += `Period,${analytics.period},\n`;
        csv += `Total Sales Revenue,${(analytics.salesRevenuePaise / 100).toFixed(2)},Gross billing revenue\n`;
        csv += `Cost of Goods Sold (COGS),${(analytics.cogsPaise / 100).toFixed(2)},Product purchase cost basis\n`;
        csv += `Gross Profit,${(analytics.grossProfitPaise / 100).toFixed(2)},Sales Revenue - COGS\n`;
        csv += `Total Operating Expenses,${(analytics.operatingExpensesPaise / 100).toFixed(2)},Rent, salary, electricity, etc.\n`;
        csv += `Net Profit,${(analytics.netProfitPaise / 100).toFixed(2)},Gross Profit - Operating Expenses\n`;
        csv += `Total Purchases This Month,${(analytics.purchaseValuePaise / 100).toFixed(2)},New inventory purchased\n`;
        csv += `Current Inventory Asset Value,${(analytics.inventoryValuePaise / 100).toFixed(2)},Current stock valuation\n`;
        csv += `Total Transactions,${analytics.transactionCount},Bills completed\n`;
      }

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(csv);
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to export CSV', message: err.message });
    }
  });

  // POST /api/parse (convenience parser endpoint)
  router.post('/parse', async (req: Request, res: Response) => {
    const { text } = req.body;
    if (typeof text !== 'string') {
      return res.status(400).json({ error: 'Invalid text', message: 'text must be a string' });
    }

    const products = await adapter.getAllProducts();
    const parsed = parseOrder(text, products);
    res.json({ ok: true, lines: parsed });
  });

  return router;
}
