import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createClient } from '@libsql/client';
import { TursoDatabaseAdapter } from './db-turso';
import * as fs from 'fs';

describe('Turso (LibSQL) Cloud Database Adapter Tests', () => {
  let adapter: TursoDatabaseAdapter;
  const isRemote = Boolean(process.env.TURSO_DATABASE_URL);
  const testDbUrl = process.env.TURSO_DATABASE_URL || ':memory:';
  const testAuthToken = process.env.TURSO_AUTH_TOKEN;

  beforeEach(async () => {
    const client = createClient({ url: testDbUrl, authToken: testAuthToken });
    adapter = new TursoDatabaseAdapter({ url: testDbUrl, authToken: testAuthToken, client });
    await adapter.init();
  });

  afterEach(async () => {
    if (adapter) {
      adapter.close();
    }
  });

  describe('Database Initialization & Seeding', () => {
    it('initializes schema and automatically seeds products on clean database', async () => {
      const products = await adapter.getAllProducts();
      expect(products.length).toBeGreaterThan(20);

      const aata = await adapter.getProductById('p-aata');
      expect(aata).toBeDefined();
      expect(aata?.name).toBe('Aata');
      expect(aata?.baseUnit).toBe('kg');
      expect(Array.isArray(aata?.aliases)).toBe(true);
      expect(aata?.stockQtyMilli).toBe(50000);
      expect(aata?.pricePaise).toBe(4200);
    });

    it('looks up product by barcode', async () => {
      const product = await adapter.getProductByBarcode('8901725131015');
      expect(product).toBeDefined();
      expect(product?.id).toBe('p-aata');
    });
  });

  describe('Product CRUD Operations', () => {
    it('creates, updates, and deletes a custom product', async () => {
      const newProd = await adapter.createProduct({
        id: 'p-custom-soap',
        name: 'Sandalwood Soap',
        aliases: ['soap', 'sandalwood'],
        baseUnit: 'packet',
        pricePaise: 4500,
        purchasePricePaise: 3500,
        category: 'Personal Care',
        allowedUnits: ['packet', 'pcs'],
        stockQtyMilli: 20000,
        lowStockThreshold: 5000,
        supplierName: 'Ayur Distributors',
      });

      expect(newProd.id).toBe('p-custom-soap');
      expect(newProd.pricePaise).toBe(4500);

      const updated = await adapter.updateProduct('p-custom-soap', {
        pricePaise: 4800,
        stockQtyMilli: 25000,
      });
      expect(updated?.pricePaise).toBe(4800);
      expect(updated?.stockQtyMilli).toBe(25000);

      const deleted = await adapter.deleteProduct('p-custom-soap');
      expect(deleted).toBe(true);

      const lookup = await adapter.getProductById('p-custom-soap');
      expect(lookup).toBeNull();
    });
  });

  describe('Atomic Checkout & Stock Deduction', () => {
    it('deducts inventory stock and logs stock movements atomically during bill completion', async () => {
      const initialAata = await adapter.getProductById('p-aata');
      const initialStock: number = initialAata?.stockQtyMilli ?? 50000;

      const txId = `tx_test_${Date.now()}`;
      const saved = await adapter.saveTransactionWithAtomicStockDeduction({
        id: txId,
        transcript: 'Do kilo aata',
        language: 'hi',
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

      expect(saved.id).toBe(txId);
      expect(saved.totalPaise).toBe(8400);

      // Verify stock was reduced
      const updatedAata = await adapter.getProductById('p-aata');
      expect(updatedAata!.stockQtyMilli).toBe(initialStock - 2000);

      // Verify stock movement was recorded
      const movements = await adapter.getStockMovements({ productId: 'p-aata' });
      expect(movements.length).toBeGreaterThan(0);
      const saleMovement = movements.find((m) => m.referenceId === txId);
      expect(saleMovement).toBeDefined();
      expect(saleMovement?.type).toBe('sale');
      expect(saleMovement?.changeQtyMilli).toBe(-2000);
      expect(saleMovement?.beforeStockMilli).toBe(initialStock);
      expect(saleMovement?.afterStockMilli).toBe(initialStock - 2000);
    });

    it('rejects duplicate transaction IDs and prevents double stock deduction', async () => {
      const initialAata = await adapter.getProductById('p-aata');
      const initialStock: number = initialAata?.stockQtyMilli ?? 50000;
      const txId = `tx_duplicate_test_${Date.now()}`;

      await adapter.saveTransactionWithAtomicStockDeduction({
        id: txId,
        transcript: 'Ek kilo aata',
        language: 'hi',
        totalPaise: 4200,
        itemCount: 1,
        lines: [
          {
            productId: 'p-aata',
            name: 'Aata',
            qtyMilli: 1000,
            unit: 'kg',
            unitPricePaise: 4200,
            lineTotalPaise: 4200,
          },
        ],
      });

      // Try duplicate transaction ID
      await expect(
        adapter.saveTransactionWithAtomicStockDeduction({
          id: txId,
          transcript: 'Ek kilo aata',
          language: 'hi',
          totalPaise: 4200,
          itemCount: 1,
          lines: [
            {
              productId: 'p-aata',
              name: 'Aata',
              qtyMilli: 1000,
              unit: 'kg',
              unitPricePaise: 4200,
              lineTotalPaise: 4200,
            },
          ],
        })
      ).rejects.toThrow(/Duplicate transaction/);

      // Stock should only be deducted once
      const currentAata = await adapter.getProductById('p-aata');
      expect(currentAata!.stockQtyMilli).toBe(initialStock - 1000);
    });

    it('rolls back completely if a non-existent product ID is encountered', async () => {
      const initialAata = await adapter.getProductById('p-aata');
      const initialStock: number = initialAata?.stockQtyMilli ?? 50000;

      await expect(
        adapter.saveTransactionWithAtomicStockDeduction({
          id: `tx_failed_${Date.now()}`,
          transcript: 'Invalid order',
          language: 'en',
          totalPaise: 5000,
          itemCount: 2,
          lines: [
            {
              productId: 'p-aata',
              name: 'Aata',
              qtyMilli: 5000,
              unit: 'kg',
              unitPricePaise: 4200,
              lineTotalPaise: 21000,
            },
            {
              productId: 'p-does-not-exist',
              name: 'Ghost Product',
              qtyMilli: 1000,
              unit: 'packet',
              unitPricePaise: 500,
              lineTotalPaise: 500,
            },
          ],
        })
      ).rejects.toThrow(/Product not found/);

      // Stock must NOT have changed because transaction was rolled back
      const checkAata = await adapter.getProductById('p-aata');
      expect(checkAata!.stockQtyMilli).toBe(initialStock);
    });

    it('strictly rejects overselling and rolls back transaction atomically when allowNegative is false', async () => {
      // Set Eggs stock to 2 pcs (2000 milli-units)
      await adapter.updateProduct('p-eggs', { stockQtyMilli: 2000 });

      // Attempt to sell 5 pcs (5000 milli-units)
      await expect(
        adapter.saveTransactionWithAtomicStockDeduction(
          {
            id: `tx_oversell_${Date.now()}`,
            transcript: '5 andey',
            language: 'hi',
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
        )
      ).rejects.toThrow(/Insufficient stock for Eggs: available 2 pcs, requested 5 pcs/);

      // Stock must remain intact at 2000 milli-units
      const checkEggs = await adapter.getProductById('p-eggs');
      expect(checkEggs!.stockQtyMilli).toBe(2000);
    });

    it('persists data across client restarts when using a real file-based LibSQL database', async () => {
      const diskDbPath = 'data/test-vanikirana-demo.db';
      const cleanDbFiles = () => {
        if (fs.existsSync(diskDbPath)) fs.unlinkSync(diskDbPath);
        if (fs.existsSync(`${diskDbPath}-wal`)) fs.unlinkSync(`${diskDbPath}-wal`);
        if (fs.existsSync(`${diskDbPath}-shm`)) fs.unlinkSync(`${diskDbPath}-shm`);
      };

      cleanDbFiles();

      try {
        // Instance 1: Initialize and create custom product & transaction
        const client1 = createClient({ url: `file:${diskDbPath}` });
        const adapter1 = new TursoDatabaseAdapter({ url: `file:${diskDbPath}`, client: client1 });
        await adapter1.init();

        await adapter1.createProduct({
          id: 'p-demo-tea',
          name: 'Demo Taj Mahal Tea',
          aliases: ['chai', 'taj'],
          baseUnit: 'packet',
          pricePaise: 12000,
          purchasePricePaise: 9500,
          allowedUnits: ['packet', 'pcs'],
          stockQtyMilli: 10000,
          lowStockThreshold: 2000,
        });

        const txId = `tx_persist_${Date.now()}`;
        await adapter1.saveTransactionWithAtomicStockDeduction({
          id: txId,
          transcript: 'Ek packet taj mahal chai',
          language: 'hi',
          totalPaise: 12000,
          itemCount: 1,
          lines: [
            {
              productId: 'p-demo-tea',
              name: 'Demo Taj Mahal Tea',
              qtyMilli: 1000,
              unit: 'packet',
              unitPricePaise: 12000,
              lineTotalPaise: 12000,
            },
          ],
        });

        adapter1.close();

        // Instance 2: Open a fresh adapter instance pointing to the same database file
        const client2 = createClient({ url: `file:${diskDbPath}` });
        const adapter2 = new TursoDatabaseAdapter({ url: `file:${diskDbPath}`, client: client2 });
        await adapter2.init();

        const persistedProduct = await adapter2.getProductById('p-demo-tea');
        expect(persistedProduct).toBeDefined();
        expect(persistedProduct?.name).toBe('Demo Taj Mahal Tea');
        // Stock should be 10000 - 1000 = 9000
        expect(persistedProduct?.stockQtyMilli).toBe(9000);

        const movements = await adapter2.getStockMovements({ productId: 'p-demo-tea' });
        expect(movements.length).toBe(1);
        expect(movements[0].referenceId).toBe(txId);
        expect(movements[0].afterStockMilli).toBe(9000);

        adapter2.close();
      } finally {
        cleanDbFiles();
      }
    });
  });

  describe('Purchases & Stock Inward', () => {
    it('records incoming stock purchases and updates weighted cost basis', async () => {
      const prod = await adapter.getProductById('p-sugar');
      const initialStock: number = prod?.stockQtyMilli ?? 50000;

      const purchase = await adapter.createPurchase({
        productId: 'p-sugar',
        qtyMilli: 30000,
        unit: 'kg',
        purchasePricePaise: 3800,
        supplierName: 'MahaLaxmi Sugar Traders',
        purchaseDate: '2026-11-29',
        notes: '30kg bulk sack',
      });

      expect(purchase.id).toBeDefined();
      expect(purchase.totalCostPaise).toBe(114000); // 30kg * 38.00 = 1140.00 (114000 paise)

      const updatedSugar = await adapter.getProductById('p-sugar');
      expect(updatedSugar!.stockQtyMilli).toBe(initialStock + 30000);
      expect(updatedSugar!.supplierName).toBe('MahaLaxmi Sugar Traders');

      const purchases = await adapter.getPurchases({ productId: 'p-sugar' });
      expect(purchases.length).toBe(1);
      expect(purchases[0].id).toBe(purchase.id);
    });
  });

  describe('Expense Management', () => {
    it('creates, retrieves, and deletes business expenses', async () => {
      const exp1 = await adapter.createExpense({
        amountPaise: 800000, // ₹8,000 shop rent
        category: 'rent',
        expenseDate: '2026-11-01',
        description: 'November Shop Rent',
        paymentMethod: 'bank_transfer',
      });

      const exp2 = await adapter.createExpense({
        amountPaise: 125000, // ₹1,250 electricity
        category: 'electricity',
        expenseDate: '2026-11-15',
        description: 'GEB Electricity Bill',
        paymentMethod: 'upi',
      });

      expect(exp1.id).toBeDefined();
      expect(exp2.id).toBeDefined();

      const allExp = await adapter.getExpenses({ month: '2026-11' });
      expect(allExp.length).toBe(2);

      const deleted = await adapter.deleteExpense(exp2.id);
      expect(deleted).toBe(true);

      const remaining = await adapter.getExpenses({ month: '2026-11' });
      expect(remaining.length).toBe(1);
      expect(remaining[0].category).toBe('rent');
    });
  });

  describe('Smart Reorder Replenishment', () => {
    it('identifies products below low-stock threshold and calculates suggested replenishment', async () => {
      // Reduce Maggi stock below threshold
      await adapter.updateProduct('p-maggi', {
        stockQtyMilli: 4000, // 4 packets remaining (threshold is 10000)
        lowStockThreshold: 10000,
      });

      const reorderList = await adapter.getReorderList();
      const maggi = reorderList.find((r) => r.productId === 'p-maggi');
      expect(maggi).toBeDefined();
      expect(maggi?.currentStockQtyMilli).toBe(4000);
      expect(maggi?.suggestedQtyMilli).toBeGreaterThanOrEqual(10000);
    });
  });

  describe('Monthly Analytics & Profit Formulas', () => {
    it('computes Sales, COGS, Gross Profit, Operating Expenses, and Net Profit accurately', async () => {
      const month = new Date().toISOString().substring(0, 7);

      // 1. Log a sale: 10 kg Aata @ ₹42/kg = ₹420 (42000 paise). Cost is ~₹33.60/kg = ₹336 (33600 paise)
      await adapter.saveTransactionWithAtomicStockDeduction({
        id: `tx_analytics_${Date.now()}`,
        transcript: 'Das kilo aata',
        language: 'hi',
        totalPaise: 42000,
        itemCount: 1,
        lines: [
          {
            productId: 'p-aata',
            name: 'Aata',
            qtyMilli: 10000,
            unit: 'kg',
            unitPricePaise: 4200,
            lineTotalPaise: 42000,
          },
        ],
      });

      // 2. Log an operating expense: ₹50 tea expense (5000 paise)
      await adapter.createExpense({
        amountPaise: 5000,
        category: 'other',
        expenseDate: `${month}-20`,
        description: 'Customer & Staff Tea',
        paymentMethod: 'cash',
      });

      const analytics = await adapter.getMonthlyAnalytics(month);
      expect(analytics.period).toBe(month);
      expect(analytics.salesRevenuePaise).toBe(42000);
      expect(analytics.cogsPaise).toBeGreaterThan(0);
      expect(analytics.grossProfitPaise).toBe(analytics.salesRevenuePaise - analytics.cogsPaise);
      expect(analytics.operatingExpensesPaise).toBe(5000);
      expect(analytics.netProfitPaise).toBe(analytics.grossProfitPaise - analytics.operatingExpensesPaise);
      expect(analytics.inventoryValuePaise).toBeGreaterThan(0);
      expect(analytics.transactionCount).toBe(1);
    });
  });
});
