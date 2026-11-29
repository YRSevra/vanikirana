import { describe, it, expect } from 'vitest';
import { parseUnitPrefix, convertToBaseUnit } from './units';
import { SEED_PRODUCTS } from './products';

describe('Unit Parser & Conversion', () => {
  describe('parseUnitPrefix', () => {
    it('parses kg and synonyms', () => {
      expect(parseUnitPrefix('kg')?.unit).toBe('kg');
      expect(parseUnitPrefix('kilo aata')?.unit).toBe('kg');
      expect(parseUnitPrefix('kilogram')?.unit).toBe('kg');
      expect(parseUnitPrefix('किलो')?.unit).toBe('kg');
      expect(parseUnitPrefix('કિલો')?.unit).toBe('kg');
    });

    it('parses g and synonyms', () => {
      expect(parseUnitPrefix('g')?.unit).toBe('g');
      expect(parseUnitPrefix('gm')?.unit).toBe('g');
      expect(parseUnitPrefix('gram')?.unit).toBe('g');
      expect(parseUnitPrefix('ग्राम')?.unit).toBe('g');
      expect(parseUnitPrefix('ગ્રામ')?.unit).toBe('g');
    });

    it('parses l and ml', () => {
      expect(parseUnitPrefix('litre')?.unit).toBe('l');
      expect(parseUnitPrefix('liter')?.unit).toBe('l');
      expect(parseUnitPrefix('ltr')?.unit).toBe('l');
      expect(parseUnitPrefix('लीटर')?.unit).toBe('l');
      expect(parseUnitPrefix('લીટર')?.unit).toBe('l');

      expect(parseUnitPrefix('ml')?.unit).toBe('ml');
      expect(parseUnitPrefix('millilitre')?.unit).toBe('ml');
      expect(parseUnitPrefix('मिलीलीटर')?.unit).toBe('ml');
    });

    it('parses packet, pcs and dozen', () => {
      expect(parseUnitPrefix('packet')?.unit).toBe('packet');
      expect(parseUnitPrefix('pack')?.unit).toBe('packet');
      expect(parseUnitPrefix('पैकेट')?.unit).toBe('packet');
      expect(parseUnitPrefix('પેકેટ')?.unit).toBe('packet');

      expect(parseUnitPrefix('pcs')?.unit).toBe('pcs');
      expect(parseUnitPrefix('piece')?.unit).toBe('pcs');
      expect(parseUnitPrefix('pieces')?.unit).toBe('pcs');
      expect(parseUnitPrefix('nos')?.unit).toBe('pcs');

      expect(parseUnitPrefix('dozen')?.unit).toBe('dozen');
      expect(parseUnitPrefix('darjan')?.unit).toBe('dozen');
      expect(parseUnitPrefix('दर्जन')?.unit).toBe('dozen');
      expect(parseUnitPrefix('ડઝન')?.unit).toBe('dozen');
    });
  });

  describe('convertToBaseUnit', () => {
    const aata = SEED_PRODUCTS.find((p) => p.id === 'p-aata')!;
    const refinedOil = SEED_PRODUCTS.find((p) => p.id === 'p-refined-oil')!;
    const eggs = SEED_PRODUCTS.find((p) => p.id === 'p-eggs')!;
    const milk = SEED_PRODUCTS.find((p) => p.id === 'p-milk')!;

    it('converts 500 g to 0.5 kg (500 milli-kg)', () => {
      const res = convertToBaseUnit(500, 'g', aata);
      expect(res.unit).toBe('kg');
      expect(res.qtyMilli).toBe(500);
      expect(res.converted).toBe(true);
      expect(res.needsReview).toBe(false);
    });

    it('converts 250 g to 0.25 kg (250 milli-kg)', () => {
      const res = convertToBaseUnit(250, 'g', aata);
      expect(res.unit).toBe('kg');
      expect(res.qtyMilli).toBe(250);
      expect(res.converted).toBe(true);
      expect(res.needsReview).toBe(false);
    });

    it('converts 1000 ml to 1 l', () => {
      const res = convertToBaseUnit(1000, 'ml', milk);
      expect(res.unit).toBe('l');
      expect(res.qtyMilli).toBe(1000);
      expect(res.converted).toBe(true);
      expect(res.needsReview).toBe(false);
    });

    it('converts half dozen eggs (500 milli-dozen) to 6 pcs (6000 milli-pcs)', () => {
      const res = convertToBaseUnit(500, 'dozen', eggs);
      expect(res.unit).toBe('pcs');
      expect(res.qtyMilli).toBe(6000);
      expect(res.converted).toBe(true);
      expect(res.needsReview).toBe(false);
    });

    it('converts 1 l refined oil to kg using density 0.91 kg/L and flags for review', () => {
      const res = convertToBaseUnit(1000, 'l', refinedOil);
      expect(res.unit).toBe('kg');
      expect(res.qtyMilli).toBe(910); // 1.0 * 0.91 = 0.91 kg = 910 milli
      expect(res.densityUsed).toBe(true);
      expect(res.needsReview).toBe(true); // Must flag density conversion for review
    });

    it('flags incompatible units for review', () => {
      const res = convertToBaseUnit(2000, 'packet', aata);
      expect(res.needsReview).toBe(true);
      expect(res.error).toContain("Incompatible unit: 'packet'");
    });
  });
});
