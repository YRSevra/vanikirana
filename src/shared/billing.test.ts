import { describe, it, expect } from 'vitest';
import { roundHalfUpPaise, computeBill } from './billing';
import { SEED_PRODUCTS } from './products';
import { ParsedLine } from './types';

describe('Billing Engine', () => {
  describe('roundHalfUpPaise - Integer Half-Up Rounding', () => {
    it('accurately rounds 0.333 kg × 4500 paise/kg to 1499 paise (Test Case 11)', () => {
      // 333 * 4500 = 1,498,500 / 1000 = 1498.5 -> rounds up to 1499 paise
      const paise = roundHalfUpPaise(333, 4500);
      expect(paise).toBe(1499);
    });

    it('rounds 2 kg × 4200 paise/kg to 8400 paise', () => {
      // 2000 * 4200 = 8,400,000 / 1000 = 8400 paise
      expect(roundHalfUpPaise(2000, 4200)).toBe(8400);
    });

    it('rounds 1 packet × 2000 paise/packet to 2000 paise', () => {
      expect(roundHalfUpPaise(1000, 2000)).toBe(2000);
    });

    it('rounds 500 g (0.5 kg) × 16000 paise/kg to 8000 paise', () => {
      expect(roundHalfUpPaise(500, 16000)).toBe(8000);
    });

    it('handles zero quantity or zero price', () => {
      expect(roundHalfUpPaise(0, 4200)).toBe(0);
      expect(roundHalfUpPaise(1000, 0)).toBe(0);
    });
  });

  describe('computeBill - Golden Test & Sum of Lines', () => {
    it('computes Golden Order exact total of 18400 paise', () => {
      // Golden Order:
      // 2 kg Aata @ ₹42 = ₹84 (8400 paise)
      // 1 packet Britannia Biscuit @ ₹20 = ₹20 (2000 paise)
      // 500 g Refined Oil @ ₹160/kg = ₹80 (8000 paise)
      // Total = 18400 paise
      const lines: ParsedLine[] = [
        {
          rawText: 'Do kilo Aata',
          productId: 'p-aata',
          candidates: ['p-aata'],
          qtyMilli: 2000,
          unit: 'kg',
          status: 'matched',
        },
        {
          rawText: 'ek packet Britannia biscuit',
          productId: 'p-britannia-biscuit',
          candidates: ['p-britannia-biscuit'],
          qtyMilli: 1000,
          unit: 'packet',
          status: 'matched',
        },
        {
          rawText: '500 gram refined tel',
          productId: 'p-refined-oil',
          candidates: ['p-refined-oil'],
          qtyMilli: 500,
          unit: 'kg',
          status: 'matched',
        },
      ];

      const bill = computeBill(lines, SEED_PRODUCTS);

      expect(bill.lines).toHaveLength(3);
      expect(bill.lines[0].lineTotalPaise).toBe(8400);
      expect(bill.lines[1].lineTotalPaise).toBe(2000);
      expect(bill.lines[2].lineTotalPaise).toBe(8000);

      // Total must equal exact sum of rounded lines
      const lineSum = bill.lines.reduce((acc, l) => acc + l.lineTotalPaise, 0);
      expect(bill.totalPaise).toBe(18400);
      expect(bill.totalPaise).toBe(lineSum);
      expect(bill.hasUnresolved).toBe(false);
    });

    it('computes Sugar and Chai Patti order exact total of 19000 paise', () => {
      // 2 kg Sugar @ ₹45/kg = 9000 paise
      // 250 g Chai Patti @ ₹400/kg = 10000 paise
      // Total = 19000 paise
      const lines: ParsedLine[] = [
        {
          rawText: 'do kilo chini',
          productId: 'p-sugar',
          candidates: ['p-sugar'],
          qtyMilli: 2000,
          unit: 'kg',
          status: 'matched',
        },
        {
          rawText: 'dhai sau gram chai patti',
          productId: 'p-chai-patti',
          candidates: ['p-chai-patti'],
          qtyMilli: 250,
          unit: 'kg',
          status: 'matched',
        },
      ];

      const bill = computeBill(lines, SEED_PRODUCTS);
      expect(bill.lines[0].lineTotalPaise).toBe(9000);
      expect(bill.lines[1].lineTotalPaise).toBe(10000);
      expect(bill.totalPaise).toBe(19000);
      expect(bill.hasUnresolved).toBe(false);
    });

    it('sets hasUnresolved = true when ambiguous or needs_review items exist', () => {
      const lines: ParsedLine[] = [
        {
          rawText: 'biscuit',
          productId: null,
          candidates: ['p-britannia-biscuit', 'p-parle-g'],
          qtyMilli: 1000,
          unit: 'packet',
          status: 'ambiguous',
        },
        {
          rawText: 'pachas kilo aata',
          productId: 'p-aata',
          candidates: ['p-aata'],
          qtyMilli: 50000,
          unit: 'kg',
          status: 'needs_review',
        },
      ];

      const bill = computeBill(lines, SEED_PRODUCTS);
      expect(bill.hasUnresolved).toBe(true);
    });
  });
});
