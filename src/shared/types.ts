export type Unit = 'kg' | 'g' | 'l' | 'ml' | 'pcs' | 'packet' | 'dozen';

export type BaseUnit = 'kg' | 'l' | 'pcs' | 'packet';

export type LineStatus = 'matched' | 'ambiguous' | 'unknown' | 'needs_review';

export interface Product {
  id: string;
  name: string;
  aliases: string[];
  baseUnit: BaseUnit;
  pricePaise: number; // Integer paise per baseUnit
  allowedUnits: Unit[];
  densityKgPerL?: number; // Optional density, e.g. 0.91 for oils
  barcode?: string; // Optional EAN-13, UPC, or custom barcode
  stockQtyMilli?: number; // Stock in integer milli-units (e.g. 50000 = 50 kg or 50 pkts)
  lowStockThreshold?: number; // Low stock warning threshold in milli-units (e.g. 10000 = 10 units)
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
}

export interface Bill {
  lines: BillLine[];
  totalPaise: number; // Integer paise = sum of lineTotalPaise
  hasUnresolved: boolean;
}
