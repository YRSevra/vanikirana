import {
  Product,
  Purchase,
  Expense,
  StockMovement,
  ReorderItem,
  MonthlyAnalytics,
  BillLine,
} from '../shared/types';

export interface StoredTransaction {
  id: string;
  transcript: string;
  language: string;
  totalPaise: number;
  itemCount: number;
  lines: string; // JSON string of BillLine[]
  createdAt: string;
}

export interface DatabaseAdapter {
  kind: 'sqlite' | 'turso';
  init?(): Promise<void> | void;
  getAllProducts(): Promise<Product[]>;
  getProductById(id: string): Promise<Product | null>;
  getProductByBarcode(barcode: string): Promise<Product | null>;
  createProduct(p: Product): Promise<Product>;
  updateProduct(id: string, updates: Partial<Product>): Promise<Product | null>;
  deleteProduct(id: string): Promise<boolean>;
  reduceProductStock(items: { productId: string; qtyMilli: number }[], allowNegative?: boolean): Promise<void>;
  updateProductPrice(id: string, pricePaise: number): Promise<Product | null>;
  saveTransaction(tx: {
    id: string;
    transcript: string;
    language: string;
    totalPaise: number;
    itemCount: number;
    lines: any[];
  }): Promise<StoredTransaction>;
  saveTransactionWithAtomicStockDeduction(
    tx: {
      id: string;
      transcript: string;
      language: string;
      totalPaise: number;
      itemCount: number;
      lines: BillLine[];
    },
    options?: { allowNegative?: boolean }
  ): Promise<StoredTransaction>;
  getTransactions(limit?: number): Promise<any[]>;
  getTransactionById(id: string): Promise<any | null>;
  createPurchase(data: {
    productId: string;
    qtyMilli: number;
    unit?: string;
    purchasePricePaise: number;
    supplierName?: string;
    purchaseDate: string;
    notes?: string;
  }): Promise<Purchase>;
  getPurchases(options?: { limit?: number; month?: string; productId?: string }): Promise<Purchase[]>;
  createExpense(data: {
    amountPaise: number;
    category: any;
    expenseDate: string;
    description: string;
    paymentMethod?: any;
  }): Promise<Expense>;
  getExpenses(options?: { month?: string; category?: string; limit?: number }): Promise<Expense[]>;
  deleteExpense(id: string): Promise<boolean>;
  getStockMovements(options?: { productId?: string; limit?: number }): Promise<StockMovement[]>;
  getReorderList(): Promise<ReorderItem[]>;
  getMonthlyAnalytics(month: string): Promise<MonthlyAnalytics>;
  close?(): Promise<void> | void;
}
