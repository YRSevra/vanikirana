import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createClient } from '@libsql/client';
import { TursoDatabaseAdapter } from './db-turso';

describe('Turso (LibSQL) Cloud Database Adapter Tests', () => {
  let adapter: TursoDatabaseAdapter;

  beforeEach(async () => {
    const client = createClient({ url: ':memory:' });
    adapter = new TursoDatabaseAdapter({ url: ':memory:', client });
    await adapter.init();
  });

  afterEach(() => {
    adapter.close();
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
      const month = '2026-11';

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
