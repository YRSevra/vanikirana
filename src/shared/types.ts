export type Unit = 'kg' | 'g' | 'l' | 'ml' | 'pcs' | 'packet' | 'dozen';

export type BaseUnit = 'kg' | 'l' | 'pcs' | 'packet';

export type LineStatus = 'matched' | 'ambiguous' | 'unknown' | 'needs_review';

export interface Product {
  id: string;
  name: string;
  aliases: string[];
  baseUnit: BaseUnit;
  pricePaise: number; // Integer paise per baseUnit (Selling Price)
  purchasePricePaise?: number; // Integer paise per baseUnit (Cost / Purchase Price)
  category?: string; // e.g. Grocery, Spices, Oils & Ghee, Beverages, Snacks, Personal Care, Household, Grains & Flours
  allowedUnits: Unit[];
  densityKgPerL?: number; // Optional density, e.g. 0.91 for oils
  barcode?: string; // Optional EAN-13, UPC, or custom barcode
  stockQtyMilli?: number; // Stock in integer milli-units (e.g. 50000 = 50 kg or 50 pkts)
  lowStockThreshold?: number; // Low stock warning threshold in milli-units (e.g. 10000 = 10 units)
  supplierName?: string; // Optional supplier or distributor name
  lastPurchaseDate?: string; // YYYY-MM-DD
}

export type ExpenseCategory =
  | 'rent'
  | 'salary'
  | 'electricity'
  | 'transport'
  | 'internet_mobile'
  | 'packaging'
  | 'maintenance'
  | 'other';

export interface Expense {
  id: string;
  amountPaise: number;
  category: ExpenseCategory;
  expenseDate: string; // YYYY-MM-DD
  description: string;
  paymentMethod: 'cash' | 'upi' | 'bank_transfer' | 'other';
  createdAt: string;
}

export interface Purchase {
  id: string;
  productId: string;
  productName: string;
  qtyMilli: number;
  unit: Unit;
  purchasePricePaise: number;
  totalCostPaise: number;
  supplierName?: string;
  purchaseDate: string; // YYYY-MM-DD
  notes?: string;
  createdAt: string;
}

export interface StockMovement {
  id: string;
  productId: string;
  productName: string;
  changeQtyMilli: number;
  type: 'sale' | 'purchase' | 'adjustment';
  referenceId?: string;
  beforeStockMilli: number;
  afterStockMilli: number;
  createdAt: string;
}

export interface ReorderItem {
  productId: string;
  productName: string;
  category: string;
  currentStockQtyMilli: number;
  lowStockThreshold: number;
  suggestedQtyMilli: number;
  unit: Unit;
  purchasePricePaise: number;
  estimatedCostPaise: number;
  supplierName?: string;
}

export interface MonthlyAnalytics {
  period: string; // YYYY-MM
  salesRevenuePaise: number;
  cogsPaise: number;
  grossProfitPaise: number;
  operatingExpensesPaise: number;
  netProfitPaise: number;
  purchaseValuePaise: number;
  inventoryValuePaise: number;
  transactionCount: number;
  lowStockCount: number;
  outOfStockCount: number;
  topSellingProducts: {
    productId: string;
    name: string;
    qtyMilli: number;
    unit: string;
    revenuePaise: number;
    profitPaise: number;
  }[];
  expenseBreakdown: {
    category: ExpenseCategory;
    amountPaise: number;
    count: number;
  }[];
}

export interface ParsedLine {
  rawText: string;
  productId: string | null;
  candidates: string[];
  qtyMilli: number; // Integer milli-units of `unit` (1.0 = 1000 milli)
  unit: Unit;
  status: LineStatus;
  reason?: string;
  originalUnit?: Unit;
  originalQtyMilli?: number;
}

export interface BillLine {
  productId: string;
  name: string;
  qtyMilli: number; // Integer milli-units of `unit`
  unit: Unit;
  unitPricePaise: number; // Integer paise per unit
  lineTotalPaise: number; // Integer paise (rounded half-up)
  costPricePaise?: number; // Integer paise per unit for historical COGS snapshotting
}

export interface Bill {
  lines: BillLine[];
  totalPaise: number; // Integer paise = sum of lineTotalPaise
  hasUnresolved: boolean;
}
