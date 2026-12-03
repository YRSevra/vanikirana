import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import httpMocks from 'node-mocks-http';
import fs from 'fs';
import path from 'path';
import {
  initDatabase,
  getAllProducts,
  getProductById,
  createPurchase,
  getPurchases,
  saveTransactionWithAtomicStockDeduction,
  createExpense,
  getExpenses,
  deleteExpense,
  getStockMovements,
  getReorderList,
  getMonthlyAnalytics,
} from './db';
import { createApp } from './index';

describe('VaniKirana 2.0 — Business Management & Smart Inventory Tests', () => {
  let db: any;
  let app: any;

  beforeEach(() => {
    const instance = createApp(':memory:');
    db = instance.db;
    app = instance.app;
  });

  afterEach(() => {
    try {
      db.close();
    } catch { }
  });

  function dispatch(options: httpMocks.RequestOptions): Promise<httpMocks.MockResponse<any>> {
    return new Promise((resolve) => {
      const req = httpMocks.createRequest(options);
      const res = httpMocks.createResponse({
        eventEmitter: require('events').EventEmitter,
      });

      res.on('end', () => {
        resolve(res);
      });

      (app as any).handle(req, res);
    });
  }

  describe('Phase 1 & 2: Inventory Catalog & Stock Purchase Entry', () => {
    it('seeds products with category, purchasePricePaise, supplier and stock thresholds', () => {
      const products = getAllProducts(db);
      expect(products.length).toBeGreaterThanOrEqual(20);

      const maggi = products.find((p) => p.id === 'p-maggi');
      expect(maggi).toBeDefined();
      expect(maggi?.category).toBe('Snacks & Biscuits');
      expect(maggi?.purchasePricePaise).toBeGreaterThan(0);
      expect(maggi?.pricePaise).toBe(1400); // ₹14
      expect(maggi?.stockQtyMilli).toBe(50000); // 50 pkts
      expect(maggi?.lowStockThreshold).toBe(10000); // 10 pkts
    });

    it('records a new stock purchase and increases inventory atomically', () => {
      const maggiBefore = getProductById(db, 'p-maggi')!;
      const beforeStock = maggiBefore.stockQtyMilli ?? 0;

      // Purchase 50 more packets of Maggi at ₹11.50 per packet
      const purchase = createPurchase(db, {
        productId: 'p-maggi',
        qtyMilli: 50000,
        unit: 'packet',
        purchasePricePaise: 1150,
        supplierName: 'Nestle Official Distributor',
        purchaseDate: '2026-11-29',
        notes: 'Invoice #NEST-8821',
      });

      expect(purchase.id).toBeDefined();
      expect(purchase.totalCostPaise).toBe(57500); // 50 * 1150

      const maggiAfter = getProductById(db, 'p-maggi')!;
      expect(maggiAfter.stockQtyMilli).toBe(beforeStock + 50000);
      expect(maggiAfter.lastPurchaseDate).toBe('2026-11-29');

      // Verify stock movement was recorded
      const movements = getStockMovements(db, { productId: 'p-maggi' });
      expect(movements.length).toBeGreaterThanOrEqual(1);
      const latestMov = movements[0];
      expect(latestMov.type).toBe('purchase');
      expect(latestMov.changeQtyMilli).toBe(50000);
      expect(latestMov.beforeStockMilli).toBe(beforeStock);
      expect(latestMov.afterStockMilli).toBe(beforeStock + 50000);
    });

    it('rejects invalid purchase quantities and negative prices', () => {
      expect(() => {
        createPurchase(db, {
          productId: 'p-maggi',
          qtyMilli: -5000,
          purchasePricePaise: 1100,
          purchaseDate: '2026-11-29',
        });
      }).toThrow(/positive integer/i);

      expect(() => {
        createPurchase(db, {
          productId: 'p-maggi',
          qtyMilli: 5000,
          purchasePricePaise: -200,
          purchaseDate: '2026-11-29',
        });
      }).toThrow(/non-negative integer/i);
    });

    it('retrieves purchase history via API endpoint', async () => {
      const postRes = await dispatch({
        method: 'POST',
        url: '/api/purchases',
        body: {
          productId: 'p-sugar',
          qtyMilli: 25000,
          unit: 'kg',
          purchasePricePaise: 3800,
          supplierName: 'Mahuva Sugar Mill',
          purchaseDate: '2026-11-29',
        },
      });
      expect(postRes.statusCode).toBe(201);

      const getRes = await dispatch({
        method: 'GET',
        url: '/api/purchases',
      });
      expect(getRes.statusCode).toBe(200);
      const data = JSON.parse(getRes._getData());
      expect(Array.isArray(data)).toBe(true);
      expect(data.length).toBeGreaterThanOrEqual(1);
      expect(data[0].productName).toBe('Sugar');
      expect(data[0].qtyMilli).toBe(25000);
    });
  });

  describe('Phase 3: Automatic Stock Reduction After Billing', () => {
    it('automatically deducts sold product quantities on bill confirmation', () => {
      const aataBefore = getProductById(db, 'p-aata')!;
      const startStock = aataBefore.stockQtyMilli ?? 50000;

      // Customer buys 2 kg of Aata (2000 milli)
      saveTransactionWithAtomicStockDeduction(db, {
        id: 'tx_test_001',
        transcript: 'Do kilo aata',
        language: 'hi-IN',
        totalPaise: 8400,
        itemCount: 1,
        lines: [
          {
            productId: 'p-aata',
            name: 'Aata',
            qtyMilli: 2000,
            unit: 'kg',
            unitPricePaise: 4200,
            lineTotalPaise: 8400,
          },
        ],
      });

      const aataAfter = getProductById(db, 'p-aata')!;
      expect(aataAfter.stockQtyMilli).toBe(startStock - 2000);

      // Verify sale stock movement
      const movements = getStockMovements(db, { productId: 'p-aata' });
      const saleMov = movements.find((m) => m.referenceId === 'tx_test_001');
      expect(saleMov).toBeDefined();
      expect(saleMov?.type).toBe('sale');
      expect(saleMov?.changeQtyMilli).toBe(-2000);
      expect(saleMov?.afterStockMilli).toBe(startStock - 2000);
    });

    it('handles multiple sales of the same product across different transactions', () => {
      const biscuitBefore = getProductById(db, 'p-britannia-biscuit')!;
      const startStock = biscuitBefore.stockQtyMilli ?? 40000;

      // Transaction 1: Customer #1 buys 1 packet
      saveTransactionWithAtomicStockDeduction(db, {
        id: 'tx_multi_01',
        transcript: 'Ek packet biscuit',
        language: 'hi-IN',
        totalPaise: 2000,
        itemCount: 1,
        lines: [
          {
            productId: 'p-britannia-biscuit',
            name: 'Britannia Biscuit',
            qtyMilli: 1000,
            unit: 'packet',
            unitPricePaise: 2000,
            lineTotalPaise: 2000,
          },
        ],
      });

      // Transaction 2: Customer #2 buys 2 packets
      saveTransactionWithAtomicStockDeduction(db, {
        id: 'tx_multi_02',
        transcript: 'Do packet biscuit',
        language: 'hi-IN',
        totalPaise: 4000,
        itemCount: 1,
        lines: [
          {
            productId: 'p-britannia-biscuit',
            name: 'Britannia Biscuit',
            qtyMilli: 2000,
            unit: 'packet',
            unitPricePaise: 2000,
            lineTotalPaise: 4000,
          },
        ],
      });

      const biscuitAfter = getProductById(db, 'p-britannia-biscuit')!;
      expect(biscuitAfter.stockQtyMilli).toBe(startStock - 3000);
    });

    it('prevents double stock deduction by rejecting duplicate transaction IDs', () => {
      const txData = {
        id: 'tx_duplicate_guard',
        transcript: 'Ek packet salt',
        language: 'hi-IN',
        totalPaise: 2500,
        itemCount: 1,
        lines: [
          {
            productId: 'p-salt',
            name: 'Salt',
            qtyMilli: 1000,
            unit: 'kg' as const,
            unitPricePaise: 2500,
            lineTotalPaise: 2500,
          },
        ],
      };

      // First save succeeds
      saveTransactionWithAtomicStockDeduction(db, txData);

      const saltAfterFirst = getProductById(db, 'p-salt')!;

      // Second save with same transaction ID must throw and not deduct again
      expect(() => {
        saveTransactionWithAtomicStockDeduction(db, txData);
      }).toThrow(/Duplicate transaction/i);

      const saltAfterSecond = getProductById(db, 'p-salt')!;
      expect(saltAfterSecond.stockQtyMilli).toBe(saltAfterFirst.stockQtyMilli);
    });

    it('strictly rejects overselling and rolls back transaction when allowNegative is false', () => {
      // Set egg stock to 2 pcs (2000 milli)
      db.prepare('UPDATE products SET stockQtyMilli = 2000 WHERE id = ?').run('p-eggs');

      // Customer purchases 5 pcs (5000 milli) - must throw and roll back
      expect(() => {
        saveTransactionWithAtomicStockDeduction(
          db,
          {
            id: 'tx_insufficient_stock',
            transcript: 'Paanch ande',
            language: 'hi-IN',
            totalPaise: 3500,
            itemCount: 1,
            lines: [
              {
                productId: 'p-eggs',
                name: 'Eggs',
                qtyMilli: 5000,
                unit: 'pcs',
                unitPricePaise: 700,
                lineTotalPaise: 3500,
              },
            ],
          },
          { allowNegative: false }
        );
      }).toThrow(/Insufficient stock for Eggs: available 2 pcs, requested 5 pcs/);

      const eggsAfter = getProductById(db, 'p-eggs')!;
      expect(eggsAfter.stockQtyMilli).toBe(2000); // Stock unmodified because transaction rolled back
    });
  });

  describe('Phase 4: Smart Product Search & Reorder Suggestions', () => {
    it('detects low-stock products and calculates suggested reorder quantities', () => {
      // Reduce Maggi stock from 50 pkts to 5 pkts (threshold is 10 pkts = 10000 milli)
      db.prepare('UPDATE products SET stockQtyMilli = 5000 WHERE id = ?').run('p-maggi');

      const reorderList = getReorderList(db);
      expect(reorderList.length).toBeGreaterThanOrEqual(1);

      const maggiReorder = reorderList.find((i) => i.productId === 'p-maggi');
      expect(maggiReorder).toBeDefined();
      expect(maggiReorder?.currentStockQtyMilli).toBe(5000);
      expect(maggiReorder?.lowStockThreshold).toBe(10000);
      expect(maggiReorder?.suggestedQtyMilli).toBeGreaterThanOrEqual(10000);
      expect(maggiReorder?.estimatedCostPaise).toBeGreaterThan(0);
    });

    it('exposes /api/inventory/reorder endpoint', async () => {
      db.prepare('UPDATE products SET stockQtyMilli = 2000 WHERE id = ?').run('p-chai-patti');

      const res = await dispatch({
        method: 'GET',
        url: '/api/inventory/reorder',
      });
      expect(res.statusCode).toBe(200);
      const data = JSON.parse(res._getData());
      expect(Array.isArray(data)).toBe(true);
    });
  });

  describe('Phase 5: Expense Management', () => {
    it('records shop expenses and computes monthly totals', () => {
      // Record Shop Rent
      const exp1 = createExpense(db, {
        amountPaise: 1200000, // ₹12,000
        category: 'rent',
        expenseDate: '2026-11-01',
        description: 'Monthly store shop rent',
        paymentMethod: 'bank_transfer',
      });
      expect(exp1.id).toBeDefined();

      // Record Electricity Bill
      const exp2 = createExpense(db, {
        amountPaise: 250000, // ₹2,500
        category: 'electricity',
        expenseDate: '2026-11-05',
        description: 'Electricity bill paid via UPI',
        paymentMethod: 'upi',
      });
      expect(exp2.id).toBeDefined();

      const expenses = getExpenses(db, { month: '2026-11' });
      expect(expenses.length).toBe(2);
      const totalPaise = expenses.reduce((sum, e) => sum + e.amountPaise, 0);
      expect(totalPaise).toBe(1450000); // ₹14,500
    });

    it('supports deleting an expense entry', () => {
      const exp = createExpense(db, {
        amountPaise: 50000,
        category: 'packaging',
        expenseDate: '2026-11-10',
        description: 'Polythene carry bags',
      });

      const deleted = deleteExpense(db, exp.id);
      expect(deleted).toBe(true);

      const remaining = getExpenses(db, { month: '2026-11' });
      expect(remaining.find((e) => e.id === exp.id)).toBeUndefined();
    });

    it('rejects invalid expense amounts', () => {
      expect(() => {
        createExpense(db, {
          amountPaise: -100,
          category: 'transport',
          expenseDate: '2026-11-10',
          description: 'Freight charge',
        });
      }).toThrow(/positive integer/i);
    });
  });

  describe('Phase 6: Monthly Business Analytics & Profit Formulas', () => {
    it('accurately calculates Sales, COGS, Gross Profit, Expenses, and Net Profit', () => {
      const currentMonth = new Date().toISOString().substring(0, 7);

      // 1. Sale: 10 kg Sugar (selling price ₹45/kg = 4500 paise, cost ₹38/kg = 3800 paise)
      // Revenue = 45000 paise (₹450). COGS = 38000 paise (₹380).
      // Gross Profit = 7000 paise (₹70).
      saveTransactionWithAtomicStockDeduction(db, {
        id: `tx_${currentMonth}-15_001`,
        transcript: 'Dus kilo cheeni',
        language: 'hi-IN',
        totalPaise: 45000,
        itemCount: 1,
        lines: [
          {
            productId: 'p-sugar',
            name: 'Sugar',
            qtyMilli: 10000,
            unit: 'kg',
            unitPricePaise: 4500,
            lineTotalPaise: 45000,
          },
        ],
      });

      // 2. Record Shop Expense in same month: ₹20 Packaging
      createExpense(db, {
        amountPaise: 2000,
        category: 'packaging',
        expenseDate: `${currentMonth}-16`,
        description: 'Packing paper',
      });

      const analytics = getMonthlyAnalytics(db, currentMonth);

      expect(analytics.period).toBe(currentMonth);
      expect(analytics.salesRevenuePaise).toBe(45000); // ₹450
      expect(analytics.cogsPaise).toBe(38000); // ₹380
      expect(analytics.grossProfitPaise).toBe(7000); // ₹450 - ₹380 = ₹70
      expect(analytics.operatingExpensesPaise).toBe(2000); // ₹20
      expect(analytics.netProfitPaise).toBe(5000); // Gross Profit (₹70) - Expenses (₹20) = ₹50

      // Inventory Asset Value should be non-zero
      expect(analytics.inventoryValuePaise).toBeGreaterThan(0);
      expect(analytics.transactionCount).toBe(1);
      expect(analytics.topSellingProducts.length).toBeGreaterThanOrEqual(1);
    });

    it('exposes /api/analytics/monthly endpoint', async () => {
      const res = await dispatch({
        method: 'GET',
        url: '/api/analytics/monthly',
        query: { month: '2026-11' },
      });
      expect(res.statusCode).toBe(200);
      const data = JSON.parse(res._getData());
      expect(data).toHaveProperty('salesRevenuePaise');
      expect(data).toHaveProperty('grossProfitPaise');
      expect(data).toHaveProperty('netProfitPaise');
      expect(data).toHaveProperty('inventoryValuePaise');
    });
  });

  describe('Phase 7: Reports & CSV Export', () => {
    it('exports sales CSV with headers and rows', async () => {
      const res = await dispatch({
        method: 'GET',
        url: '/api/reports/export-csv',
        query: { type: 'sales', month: '2026-11' },
      });
      expect(res.statusCode).toBe(200);
      expect(res._getHeaders()['content-type']).toContain('text/csv');
      const csv = res._getData();
      expect(csv).toContain('Transaction ID,Date & Time,Item Count,Total Amount');
    });

    it('exports inventory CSV with prices, stock and suppliers', async () => {
      const res = await dispatch({
        method: 'GET',
        url: '/api/reports/export-csv',
        query: { type: 'inventory' },
      });
      expect(res.statusCode).toBe(200);
      expect(res._getHeaders()['content-type']).toContain('text/csv');
      const csv = res._getData();
      expect(csv).toContain('Product ID,Name,Category,Barcode,Base Unit,Selling Price');
      expect(csv).toContain('Sugar');
      expect(csv).toContain('Maggi');
    });

    it('exports profit-loss summary CSV', async () => {
      const res = await dispatch({
        method: 'GET',
        url: '/api/reports/export-csv',
        query: { type: 'profit-loss', month: '2026-11' },
      });
      expect(res.statusCode).toBe(200);
      expect(res._getHeaders()['content-type']).toContain('text/csv');
      const csv = res._getData();
      expect(csv).toContain('Metric,Value (₹),Notes');
      expect(csv).toContain('Total Sales Revenue');
      expect(csv).toContain('Cost of Goods Sold (COGS)');
      expect(csv).toContain('Gross Profit');
      expect(csv).toContain('Net Profit');
    });
  });

  describe('Database Restart Persistence', () => {
    it('persists products, stock, purchases and expenses across database reopens', () => {
      const testDbPath = path.join(process.cwd(), 'data', 'test_persistence_v2.db');
      if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);

      // Open database #1
      const db1 = initDatabase(testDbPath);
      createPurchase(db1, {
        productId: 'p-maggi',
        qtyMilli: 20000,
        purchasePricePaise: 1100,
        supplierName: 'Test Supplier',
        purchaseDate: '2026-11-29',
      });
      createExpense(db1, {
        amountPaise: 50000,
        category: 'rent',
        expenseDate: '2026-11-29',
        description: 'Persistent test rent',
      });
      db1.close();

      // Reopen database #2
      const db2 = initDatabase(testDbPath);
      const maggi = getProductById(db2, 'p-maggi');
      expect(maggi?.stockQtyMilli).toBe(70000); // 50k seed + 20k purchase

      const purchases = getPurchases(db2);
      expect(purchases.length).toBe(1);
      expect(purchases[0].supplierName).toBe('Test Supplier');

      const expenses = getExpenses(db2);
      expect(expenses.length).toBe(1);
      expect(expenses[0].description).toBe('Persistent test rent');

      db2.close();
      if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);
    });
  });
});
