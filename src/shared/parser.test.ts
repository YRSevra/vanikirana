import { describe, it, expect } from 'vitest';
import { parseOrder, splitOrderSegments, matchProduct } from './parser';
import { computeBill } from './billing';
import { SEED_PRODUCTS } from './products';

describe('Order Parser', () => {
  describe('splitOrderSegments', () => {
    it('splits by comma and plus', () => {
      expect(splitOrderSegments('2 kg aata, 1 packet maggi + 1 l milk')).toEqual([
        '2 kg aata',
        '1 packet maggi',
        '1 l milk',
      ]);
    });

    it('splits by Hindi and Hinglish conjunctions (aur, और, phir, tatha)', () => {
      expect(splitOrderSegments('2 kg aata aur 1 packet maggi')).toEqual([
        '2 kg aata',
        '1 packet maggi',
      ]);
      expect(splitOrderSegments('2 kg aata और 1 packet maggi')).toEqual([
        '2 kg aata',
        '1 packet maggi',
      ]);
      expect(splitOrderSegments('2 kg aata tatha 1 packet maggi phir 1 l doodh')).toEqual([
        '2 kg aata',
        '1 packet maggi',
        '1 l doodh',
      ]);
    });

    it('splits by Gujarati conjunctions (ane, અને)', () => {
      expect(splitOrderSegments('બે કિલો ખાંડ અને અડધો કિલો તેલ')).toEqual([
        'બે કિલો ખાંડ',
        'અડધો કિલો તેલ',
      ]);
      expect(splitOrderSegments('2 kg chawal ane 1 packet maggi')).toEqual([
        '2 kg chawal',
        '1 packet maggi',
      ]);
    });
  });

  describe('Required Test Cases 1 - 10 (Section 12)', () => {
    // 1. "Do kilo Aata, ek packet Britannia biscuit aur 500 gram refined tel"
    it('Case 1: parses "Do kilo Aata, ek packet Britannia biscuit aur 500 gram refined tel" -> 18400 paise', () => {
      const order = 'Do kilo Aata, ek packet Britannia biscuit aur 500 gram refined tel';
      const lines = parseOrder(order, SEED_PRODUCTS);

      expect(lines).toHaveLength(3);

      // Line 1: Aata 2 kg
      expect(lines[0].productId).toBe('p-aata');
      expect(lines[0].qtyMilli).toBe(2000);
      expect(lines[0].unit).toBe('kg');
      expect(lines[0].status).toBe('matched');

      // Line 2: Britannia 1 packet
      expect(lines[1].productId).toBe('p-britannia-biscuit');
      expect(lines[1].qtyMilli).toBe(1000);
      expect(lines[1].unit).toBe('packet');
      expect(lines[1].status).toBe('matched');

      // Line 3: Refined oil 0.5 kg (from 500 g)
      expect(lines[2].productId).toBe('p-refined-oil');
      expect(lines[2].qtyMilli).toBe(500);
      expect(lines[2].unit).toBe('kg');
      expect(lines[2].status).toBe('matched');

      // Total bill
      const bill = computeBill(lines, SEED_PRODUCTS);
      expect(bill.totalPaise).toBe(18400);
      expect(bill.hasUnresolved).toBe(false);
    });

    // 2. "do kilo chini aur dhai sau gram chai patti"
    it('Case 2: parses "do kilo chini aur dhai sau gram chai patti" -> 19000 paise', () => {
      const order = 'do kilo chini aur dhai sau gram chai patti';
      const lines = parseOrder(order, SEED_PRODUCTS);

      expect(lines).toHaveLength(2);

      // Sugar: 2 kg
      expect(lines[0].productId).toBe('p-sugar');
      expect(lines[0].qtyMilli).toBe(2000);
      expect(lines[0].unit).toBe('kg');
      expect(lines[0].status).toBe('matched');

      // Chai Patti: 250 g / 0.25 kg (250 milli-kg)
      expect(lines[1].productId).toBe('p-chai-patti');
      expect(lines[1].qtyMilli).toBe(250);
      expect(lines[1].unit).toBe('kg');
      expect(lines[1].status).toBe('matched');

      const bill = computeBill(lines, SEED_PRODUCTS);
      expect(bill.totalPaise).toBe(19000);
      expect(bill.hasUnresolved).toBe(false);
    });

    // 3. "બે કિલો ખાંડ અને અડધો કિલો તેલ"
    it('Case 3: parses "બે કિલો ખાંડ અને અડધો કિલો તેલ" -> Sugar 2 kg, Oil ambiguous', () => {
      const order = 'બે કિલો ખાંડ અને અડધો કિલો તેલ';
      const lines = parseOrder(order, SEED_PRODUCTS);

      expect(lines).toHaveLength(2);

      // Sugar: 2 kg matched
      expect(lines[0].productId).toBe('p-sugar');
      expect(lines[0].qtyMilli).toBe(2000);
      expect(lines[0].unit).toBe('kg');
      expect(lines[0].status).toBe('matched');

      // Generic oil: ambiguous
      expect(lines[1].productId).toBeNull();
      expect(lines[1].status).toBe('ambiguous');
      expect(lines[1].candidates).toEqual(
        expect.arrayContaining(['p-refined-oil', 'p-groundnut-oil', 'p-mustard-oil'])
      );
    });

    // 4. "one litre milk and half dozen eggs"
    it('Case 4: parses "one litre milk and half dozen eggs" -> Milk 1 L, Eggs 6 pcs', () => {
      const order = 'one litre milk and half dozen eggs';
      const lines = parseOrder(order, SEED_PRODUCTS);

      expect(lines).toHaveLength(2);

      // Milk: 1 litre
      expect(lines[0].productId).toBe('p-milk');
      expect(lines[0].qtyMilli).toBe(1000);
      expect(lines[0].unit).toBe('l');
      expect(lines[0].status).toBe('matched');

      // Eggs: 6 pieces
      expect(lines[1].productId).toBe('p-eggs');
      expect(lines[1].qtyMilli).toBe(6000);
      expect(lines[1].unit).toBe('pcs');
      expect(lines[1].status).toBe('matched');

      const bill = computeBill(lines, SEED_PRODUCTS);
      // 1 L milk (5600) + 6 eggs (6 * 700 = 4200) = 9800 paise
      expect(bill.totalPaise).toBe(9800);
    });

    // 5. "teen packet maggi, ek kilo chawal"
    it('Case 5: parses "teen packet maggi, ek kilo chawal" -> Maggi 3 packets, Rice 1 kg', () => {
      const order = 'teen packet maggi, ek kilo chawal';
      const lines = parseOrder(order, SEED_PRODUCTS);

      expect(lines).toHaveLength(2);

      // Maggi: 3 packets
      expect(lines[0].productId).toBe('p-maggi');
      expect(lines[0].qtyMilli).toBe(3000);
      expect(lines[0].unit).toBe('packet');
      expect(lines[0].status).toBe('matched');

      // Rice: 1 kg
      expect(lines[1].productId).toBe('p-rice');
      expect(lines[1].qtyMilli).toBe(1000);
      expect(lines[1].unit).toBe('kg');
      expect(lines[1].status).toBe('matched');

      const bill = computeBill(lines, SEED_PRODUCTS);
      // Maggi 3 * 1400 = 4200; Rice 1 * 6000 = 6000; Total = 10200
      expect(bill.totalPaise).toBe(10200);
    });

    // 6. "biscuit"
    it('Case 6: parses generic "biscuit" -> ambiguous', () => {
      const lines = parseOrder('biscuit', SEED_PRODUCTS);
      expect(lines).toHaveLength(1);
      expect(lines[0].status).toBe('ambiguous');
      expect(lines[0].productId).toBeNull();
      expect(lines[0].candidates).toEqual(
        expect.arrayContaining(['p-britannia-biscuit', 'p-parle-g'])
      );
    });

    // 7. "ek kilo kaju"
    it('Case 7: parses "ek kilo kaju" -> unknown', () => {
      const lines = parseOrder('ek kilo kaju', SEED_PRODUCTS);
      expect(lines).toHaveLength(1);
      expect(lines[0].status).toBe('unknown');
      expect(lines[0].productId).toBeNull();
    });

    // 8. "pachas kilo aata"
    it('Case 8: parses "pachas kilo aata" -> needs_review (> 25 kg)', () => {
      const lines = parseOrder('pachas kilo aata', SEED_PRODUCTS);
      expect(lines).toHaveLength(1);
      expect(lines[0].productId).toBe('p-aata');
      expect(lines[0].qtyMilli).toBe(50000);
      expect(lines[0].status).toBe('needs_review');
      expect(lines[0].reason).toContain('Suspiciously large quantity');
    });

    // 9. "2 packet aata"
    it('Case 9: parses "2 packet aata" -> needs_review (incompatible unit)', () => {
      const lines = parseOrder('2 packet aata', SEED_PRODUCTS);
      expect(lines).toHaveLength(1);
      expect(lines[0].productId).toBe('p-aata');
      expect(lines[0].status).toBe('needs_review');
      expect(lines[0].reason).toContain("Incompatible unit");
    });

    // 10. "दो किलो आटा और एक पैकेट पारले जी"
    it('Case 10: parses "दो किलो आटा और एक पैकेट पारले जी" in Devanagari script', () => {
      const order = 'दो किलो आटा और एक पैकेट पारले जी';
      const lines = parseOrder(order, SEED_PRODUCTS);

      expect(lines).toHaveLength(2);

      // Aata: 2 kg
      expect(lines[0].productId).toBe('p-aata');
      expect(lines[0].qtyMilli).toBe(2000);
      expect(lines[0].unit).toBe('kg');
      expect(lines[0].status).toBe('matched');

      // Parle-G: 1 packet
      expect(lines[1].productId).toBe('p-parle-g');
      expect(lines[1].qtyMilli).toBe(1000);
      expect(lines[1].unit).toBe('packet');
      expect(lines[1].status).toBe('matched');
    });
  });

  describe('Edge Cases & Robustness', () => {
    it('handles empty strings without throwing', () => {
      expect(parseOrder('', SEED_PRODUCTS)).toEqual([]);
      expect(parseOrder('   ', SEED_PRODUCTS)).toEqual([]);
    });

    it('handles emoji and special characters without throwing', () => {
      const res = parseOrder('🌾 🛒 📦 2 kg aata 😊', SEED_PRODUCTS);
      expect(res.length).toBeGreaterThan(0);
      expect(res[0].productId).toBe('p-aata');
      expect(res[0].qtyMilli).toBe(2000);
    });

    it('handles punctuation-only text without throwing', () => {
      expect(parseOrder('...,,, +++ ???', SEED_PRODUCTS)).toEqual([]);
    });

    it('differentiates exact brand match from generic ambiguity', () => {
      // "britannia biscuit" must match Britannia exactly, NOT ambiguous
      const res1 = parseOrder('1 packet britannia biscuit', SEED_PRODUCTS);
      expect(res1[0].productId).toBe('p-britannia-biscuit');
      expect(res1[0].status).toBe('matched');

      // "refined tel" matches refined oil, NOT ambiguous
      const res2 = parseOrder('1 kg refined tel', SEED_PRODUCTS);
      expect(res2[0].productId).toBe('p-refined-oil');
      expect(res2[0].status).toBe('matched');

      // generic "tel" must be ambiguous
      const res3 = parseOrder('1 kg tel', SEED_PRODUCTS);
      expect(res3[0].status).toBe('ambiguous');
    });

    it('flags lines with missing quantity for review', () => {
      const res = parseOrder('aata', SEED_PRODUCTS);
      expect(res).toHaveLength(1);
      expect(res[0].productId).toBe('p-aata');
      expect(res[0].qtyMilli).toBe(1000); // Defaults to 1 kg
      expect(res[0].status).toBe('needs_review');
      expect(res[0].reason).toContain('Quantity was missing');
    });
  });
});
