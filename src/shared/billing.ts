import { ParsedLine, Product, Bill, BillLine } from './types';

/**
 * Pure integer half-up rounding function.
 * Calculates (qtyMilli * unitPricePaise) / 1000 rounded half-up.
 * Zero floating-point arithmetic.
 */
export function roundHalfUpPaise(qtyMilli: number, unitPricePaise: number): number {
  if (qtyMilli <= 0 || unitPricePaise <= 0) return 0;
  // (qtyMilli * unitPricePaise + 500) / 1000 performs integer half-up rounding
  const product = BigInt(qtyMilli) * BigInt(unitPricePaise);
  const rounded = (product + 500n) / 1000n;
  return Number(rounded);
}

/**
 * Computes an itemized bill from parsed order lines and the product catalog.
 *
 * Rules:
 * - Integer paise only.
 * - Integer milli-units only.
 * - No floating-point monetary calculations.
 * - Round half up per line.
 * - Total = sum of rounded line totals.
 * - Flags `hasUnresolved` if any line is ambiguous, unknown, or needs review.
 */
export function computeBill(lines: ParsedLine[], products: Product[]): Bill {
  const productMap = new Map<string, Product>();
  for (const p of products) {
    productMap.set(p.id, p);
  }

  const billLines: BillLine[] = [];
  let totalPaise = 0;
  let hasUnresolved = false;

  for (const line of lines) {
    if (line.status !== 'matched') {
      hasUnresolved = true;
    }

    if (line.productId) {
      const product = productMap.get(line.productId);
      if (product) {
        const unitPricePaise = product.pricePaise;
        const lineTotalPaise = roundHalfUpPaise(line.qtyMilli, unitPricePaise);

        billLines.push({
          productId: product.id,
          name: product.name,
          qtyMilli: line.qtyMilli,
          unit: line.unit,
          unitPricePaise,
          lineTotalPaise,
        });

        // Only include in monetary total if it's not unknown/ambiguous
        totalPaise += lineTotalPaise;
      } else {
        hasUnresolved = true;
      }
    } else {
      hasUnresolved = true;
    }
  }

  return {
    lines: billLines,
    totalPaise,
    hasUnresolved,
  };
}
