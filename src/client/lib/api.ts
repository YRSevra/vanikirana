import {
  Product,
  Purchase,
  Expense,
  ExpenseCategory,
  StockMovement,
  ReorderItem,
  MonthlyAnalytics,
} from '../../shared/types';

const API_BASE = '/api';

export function getStoreAccessCode(): string | null {
  try {
    if (typeof window === 'undefined') return null;
    const urlParams = new URLSearchParams(window.location.search);
    const codeFromUrl = urlParams.get('access_code');
    if (codeFromUrl) {
      sessionStorage.setItem('vanikirana_access_code', codeFromUrl);
      return codeFromUrl;
    }
    return sessionStorage.getItem('vanikirana_access_code') || localStorage.getItem('vanikirana_access_code');
  } catch {
    return null;
  }
}

export function setStoreAccessCode(code: string | null): void {
  try {
    if (code) {
      sessionStorage.setItem('vanikirana_access_code', code);
    } else {
      sessionStorage.removeItem('vanikirana_access_code');
      localStorage.removeItem('vanikirana_access_code');
    }
  } catch {}
}

function getAuthHeaders(): Record<string, string> {
  const code = getStoreAccessCode();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (code) {
    headers['x-store-access-code'] = code;
  }
  return headers;
}

export async function checkHealth(): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/health`);
    const data = await res.json();
    return Boolean(data.ok);
  } catch (err) {
    return false;
  }
}

export async function fetchProducts(): Promise<Product[]> {
  const res = await fetch(`${API_BASE}/products`);
  if (!res.ok) {
    throw new Error(`Failed to fetch products: ${res.statusText}`);
  }
  return res.json();
}

export async function updateProductPrice(id: string, pricePaise: number): Promise<Product> {
  const res = await fetch(`${API_BASE}/products/${id}`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify({ pricePaise }),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || 'Failed to update product price');
  }
  return res.json();
}

export async function createTransaction(payload: {
  transcript: string;
  language: string;
  lines: Array<{
    productId: string;
    qtyMilli: number;
    unit: string;
  }>;
  id?: string;
  allowNegative?: boolean;
}): Promise<any> {
  const res = await fetch(`${API_BASE}/transactions`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || 'Failed to save transaction');
  }
  return res.json();
}

export async function fetchTransactions(limit = 50): Promise<any[]> {
  const res = await fetch(`${API_BASE}/transactions?limit=${limit}`);
  if (!res.ok) {
    throw new Error(`Failed to fetch transactions: ${res.statusText}`);
  }
  return res.json();
}

export async function fetchProductByBarcode(barcode: string): Promise<Product | null> {
  const res = await fetch(`${API_BASE}/products/barcode/${encodeURIComponent(barcode)}`);
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Barcode lookup failed: ${res.statusText}`);
  }
  return res.json();
}

export async function createProduct(product: Partial<Product>): Promise<Product> {
  const res = await fetch(`${API_BASE}/products`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(product),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || 'Failed to create product');
  }
  return res.json();
}

export async function updateProduct(id: string, updates: Partial<Product>): Promise<Product> {
  const res = await fetch(`${API_BASE}/products/${id}`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify(updates),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || 'Failed to update product');
  }
  return res.json();
}

export async function deleteProduct(id: string): Promise<boolean> {
  const res = await fetch(`${API_BASE}/products/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || 'Failed to delete product');
  }
  const data = await res.json();
  return Boolean(data.ok);
}

export function getTransactionPdfUrl(id: string): string {
  const code = getStoreAccessCode();
  return code
    ? `${API_BASE}/transactions/${id}/pdf?access_code=${encodeURIComponent(code)}`
    : `${API_BASE}/transactions/${id}/pdf`;
}

export async function fetchPurchases(options: { month?: string; productId?: string; limit?: number } = {}): Promise<Purchase[]> {
  const params = new URLSearchParams();
  if (options.month) params.append('month', options.month);
  if (options.productId) params.append('productId', options.productId);
  if (options.limit) params.append('limit', String(options.limit));

  const res = await fetch(`${API_BASE}/purchases?${params.toString()}`);
  if (!res.ok) {
    throw new Error(`Failed to fetch purchases: ${res.statusText}`);
  }
  return res.json();
}

export async function createPurchase(payload: {
  productId: string;
  qtyMilli: number;
  unit?: string;
  purchasePricePaise: number;
  supplierName?: string;
  purchaseDate?: string;
  notes?: string;
}): Promise<Purchase> {
  const res = await fetch(`${API_BASE}/purchases`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || 'Failed to record stock purchase');
  }
  const data = await res.json();
  return data.purchase;
}

export async function fetchExpenses(options: { month?: string; category?: string; limit?: number } = {}): Promise<Expense[]> {
  const params = new URLSearchParams();
  if (options.month) params.append('month', options.month);
  if (options.category) params.append('category', options.category);
  if (options.limit) params.append('limit', String(options.limit));

  const res = await fetch(`${API_BASE}/expenses?${params.toString()}`);
  if (!res.ok) {
    throw new Error(`Failed to fetch expenses: ${res.statusText}`);
  }
  return res.json();
}

export async function createExpense(payload: {
  amountPaise: number;
  category: ExpenseCategory;
  expenseDate?: string;
  description: string;
  paymentMethod?: string;
}): Promise<Expense> {
  const res = await fetch(`${API_BASE}/expenses`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || 'Failed to record expense');
  }
  const data = await res.json();
  return data.expense;
}

export async function deleteExpense(id: string): Promise<boolean> {
  const res = await fetch(`${API_BASE}/expenses/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || 'Failed to delete expense');
  }
  return true;
}

export async function fetchReorderList(): Promise<ReorderItem[]> {
  const res = await fetch(`${API_BASE}/inventory/reorder`);
  if (!res.ok) {
    throw new Error(`Failed to fetch reorder list: ${res.statusText}`);
  }
  return res.json();
}

export async function fetchStockMovements(options: { productId?: string; limit?: number } = {}): Promise<StockMovement[]> {
  const params = new URLSearchParams();
  if (options.productId) params.append('productId', options.productId);
  if (options.limit) params.append('limit', String(options.limit));

  const res = await fetch(`${API_BASE}/inventory/movements?${params.toString()}`);
  if (!res.ok) {
    throw new Error(`Failed to fetch stock movements: ${res.statusText}`);
  }
  return res.json();
}

export async function fetchMonthlyAnalytics(month?: string): Promise<MonthlyAnalytics> {
  const m = month || new Date().toISOString().substring(0, 7);
  const res = await fetch(`${API_BASE}/analytics/monthly?month=${encodeURIComponent(m)}`);
  if (!res.ok) {
    throw new Error(`Failed to fetch monthly analytics: ${res.statusText}`);
  }
  return res.json();
}

export function getExportCsvUrl(type: 'sales' | 'inventory' | 'expenses' | 'profit-loss', month?: string): string {
  const m = month || new Date().toISOString().substring(0, 7);
  const code = getStoreAccessCode();
  const base = `${API_BASE}/reports/export-csv?type=${type}&month=${encodeURIComponent(m)}`;
  return code ? `${base}&access_code=${encodeURIComponent(code)}` : base;
}
