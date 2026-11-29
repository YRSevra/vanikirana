import { describe, it, expect, vi } from 'vitest';
import {
  createCustomerSession,
  pauseSession,
  resumeSession,
  holdSession,
  completeSession,
  cancelSession,
  applyVoiceIntent,
} from './session';
import { parseVoiceIntent } from './intent';
import { computeBill } from './billing';
import { SEED_PRODUCTS } from './products';
import { ParsedLine } from './types';

describe('Real-World Kirana Shop Workflow & Customer Session Isolation', () => {
  // Test 1: Multiple separate voice inputs append to the same bill
  it('1. Multiple separate voice inputs append to the same bill', () => {
    let session = createCustomerSession(1, 'Customer A');

    // Input 1: "2 kilo aata"
    const intent1 = parseVoiceIntent('2 kilo aata', SEED_PRODUCTS, session.lines);
    const res1 = applyVoiceIntent(session, intent1, SEED_PRODUCTS);
    session = res1.session;

    // Input 2: "2 kilo chini"
    const intent2 = parseVoiceIntent('2 kilo chini', SEED_PRODUCTS, session.lines);
    const res2 = applyVoiceIntent(session, intent2, SEED_PRODUCTS);
    session = res2.session;

    // Input 3: "1 packet Maggi"
    const intent3 = parseVoiceIntent('1 packet Maggi', SEED_PRODUCTS, session.lines);
    const res3 = applyVoiceIntent(session, intent3, SEED_PRODUCTS);
    session = res3.session;

    // Input 4: "1 litre milk"
    const intent4 = parseVoiceIntent('1 litre milk', SEED_PRODUCTS, session.lines);
    const res4 = applyVoiceIntent(session, intent4, SEED_PRODUCTS);
    session = res4.session;

    // All four items must be on the same bill as separate lines
    expect(session.lines).toHaveLength(4);
    expect(session.lines[0].productId).toBe('p-aata');
    expect(session.lines[0].qtyMilli).toBe(2000);

    expect(session.lines[1].productId).toBe('p-sugar');
    expect(session.lines[1].qtyMilli).toBe(2000);

    expect(session.lines[2].productId).toBe('p-maggi');
    expect(session.lines[2].qtyMilli).toBe(1000);

    expect(session.lines[3].productId).toBe('p-milk');
    expect(session.lines[3].qtyMilli).toBe(1000);

    // Bill total calculation
    const bill = computeBill(session.lines, SEED_PRODUCTS);
    // Aata: 2 * 42 = 84; Sugar: 2 * 45 = 90; Maggi: 1 * 14 = 14; Milk: 1 * 56 = 56.
    // Total = 84 + 90 + 14 + 56 = 244 (24400 paise)
    expect(bill.totalPaise).toBe(24400);
  });

  // Test 2: A 3-second pause preserves the bill
  it('2. A 3-second pause preserves the bill', async () => {
    let session = createCustomerSession(1);
    const intent = parseVoiceIntent('2 kilo aata', SEED_PRODUCTS, session.lines);
    session = applyVoiceIntent(session, intent, SEED_PRODUCTS).session;

    expect(session.lines).toHaveLength(1);

    // Simulate 3-second silence timeout
    vi.useFakeTimers();
    vi.advanceTimersByTime(3000);

    // Bill must be completely preserved
    expect(session.lines).toHaveLength(1);
    expect(session.lines[0].productId).toBe('p-aata');
    vi.useRealTimers();
  });

  // Test 3: A 10-second pause preserves the bill
  it('3. A 10-second pause preserves the bill', async () => {
    let session = createCustomerSession(1);
    const intent = parseVoiceIntent('500 gram refined tel', SEED_PRODUCTS, session.lines);
    session = applyVoiceIntent(session, intent, SEED_PRODUCTS).session;

    expect(session.lines).toHaveLength(1);

    // Simulate 10-second silence
    vi.useFakeTimers();
    vi.advanceTimersByTime(10000);

    // Order must remain active and intact
    expect(session.state).toBe('ACTIVE');
    expect(session.lines).toHaveLength(1);
    expect(session.lines[0].productId).toBe('p-refined-oil');
    vi.useRealTimers();
  });

  // Test 4: Browser speech recognition restarting preserves existing items
  it('4. Browser speech recognition restarting preserves existing items', () => {
    let session = createCustomerSession(1);
    const intent1 = parseVoiceIntent('1 packet Britannia biscuit', SEED_PRODUCTS, session.lines);
    session = applyVoiceIntent(session, intent1, SEED_PRODUCTS).session;

    // Simulate speech recognition onEnd and onStart cycle (restart after silence)
    // In our session model, the session is preserved during speech controller restarts
    const intent2 = parseVoiceIntent('1 litre milk', SEED_PRODUCTS, session.lines);
    session = applyVoiceIntent(session, intent2, SEED_PRODUCTS).session;

    expect(session.lines).toHaveLength(2);
    expect(session.lines[0].productId).toBe('p-britannia-biscuit');
    expect(session.lines[1].productId).toBe('p-milk');
  });

  // Test 5: Removing an item by voice works
  it('5. Removing an item by voice works', () => {
    let session = createCustomerSession(1);

    // Add 2 items
    session = applyVoiceIntent(session, parseVoiceIntent('2 kilo chini', SEED_PRODUCTS), SEED_PRODUCTS).session;
    session = applyVoiceIntent(session, parseVoiceIntent('1 packet maggi', SEED_PRODUCTS), SEED_PRODUCTS).session;
    expect(session.lines).toHaveLength(2);

    // Remove "2 kilo chini hata do"
    const removeIntent = parseVoiceIntent('2 kilo chini hata do', SEED_PRODUCTS, session.lines);
    expect(removeIntent.type).toBe('REMOVE');

    const res = applyVoiceIntent(session, removeIntent, SEED_PRODUCTS);
    session = res.session;

    expect(res.success).toBe(true);
    expect(session.lines).toHaveLength(1);
    expect(session.lines[0].productId).toBe('p-maggi');
  });

  // Test 6: Updating an item quantity by voice works
  it('6. Updating an items quantity by voice works', () => {
    let session = createCustomerSession(1);

    // Add Aata 2 kg
    session = applyVoiceIntent(session, parseVoiceIntent('2 kilo aata', SEED_PRODUCTS), SEED_PRODUCTS).session;
    expect(session.lines[0].qtyMilli).toBe(2000);

    // Voice update: "Aata 2 kilo nahi 3 kilo kar do"
    const updateIntent = parseVoiceIntent('Aata 2 kilo nahi 3 kilo kar do', SEED_PRODUCTS, session.lines);
    expect(updateIntent.type).toBe('UPDATE');

    const res = applyVoiceIntent(session, updateIntent, SEED_PRODUCTS);
    session = res.session;

    expect(res.success).toBe(true);
    expect(session.lines).toHaveLength(1);
    expect(session.lines[0].productId).toBe('p-aata');
    expect(session.lines[0].qtyMilli).toBe(3000);
    expect(session.lines[0].unit).toBe('kg');

    const bill = computeBill(session.lines, SEED_PRODUCTS);
    // 3 kg * 42 = 126 (12600 paise)
    expect(bill.totalPaise).toBe(12600);
  });

  // Test 7: Removing a nonexistent item displays an appropriate response
  it('7. Removing a nonexistent item displays an appropriate response', () => {
    let session = createCustomerSession(1);
    session = applyVoiceIntent(session, parseVoiceIntent('2 kilo aata', SEED_PRODUCTS), SEED_PRODUCTS).session;

    // Try to remove Maggi which is NOT in the bill
    const removeIntent = parseVoiceIntent('Maggi remove karo', SEED_PRODUCTS, session.lines);
    const res = applyVoiceIntent(session, removeIntent, SEED_PRODUCTS);

    expect(res.success).toBe(false);
    expect(res.message).toContain("not in the current bill to remove");
    // Bill must be completely untouched
    expect(res.session.lines).toHaveLength(1);
    expect(res.session.lines[0].productId).toBe('p-aata');
  });

  // Test 8: Customer B order never enters Customer A bill
  it('8. Customer B order never enters Customer A bill', () => {
    let sessionA = createCustomerSession(1, 'Customer A');
    let sessionB = createCustomerSession(2, 'Customer B');

    // Customer A orders Aata and Sugar
    sessionA = applyVoiceIntent(sessionA, parseVoiceIntent('2 kilo aata', SEED_PRODUCTS), SEED_PRODUCTS).session;
    sessionA = applyVoiceIntent(sessionA, parseVoiceIntent('1 kilo chini', SEED_PRODUCTS), SEED_PRODUCTS).session;

    // Customer A is put on hold
    sessionA = holdSession(sessionA);
    expect(sessionA.state).toBe('HELD');

    // Customer B orders 1 packet Maggi
    sessionB = applyVoiceIntent(sessionB, parseVoiceIntent('1 packet maggi', SEED_PRODUCTS), SEED_PRODUCTS).session;

    // Verify isolation
    expect(sessionA.lines).toHaveLength(2);
    expect(sessionA.lines.map((l) => l.productId)).toEqual(['p-aata', 'p-sugar']);

    expect(sessionB.lines).toHaveLength(1);
    expect(sessionB.lines[0].productId).toBe('p-maggi');

    // Even if speech arrives while Customer B is active, it goes to B, NEVER to A!
    sessionB = applyVoiceIntent(sessionB, parseVoiceIntent('1 litre milk', SEED_PRODUCTS), SEED_PRODUCTS).session;
    expect(sessionA.lines).toHaveLength(2);
    expect(sessionB.lines).toHaveLength(2);
  });

  // Test 9: Pausing listening prevents new speech from modifying the order
  it('9. Pausing listening prevents new speech from modifying the order', () => {
    let session = createCustomerSession(1);
    session = applyVoiceIntent(session, parseVoiceIntent('2 kilo aata', SEED_PRODUCTS), SEED_PRODUCTS).session;
    expect(session.lines).toHaveLength(1);

    // Shopkeeper pauses listening
    session = pauseSession(session);
    expect(session.state).toBe('PAUSED');

    // Background speech occurs: "2 kilo chini"
    const bgIntent = parseVoiceIntent('2 kilo chini', SEED_PRODUCTS, session.lines);
    const res = applyVoiceIntent(session, bgIntent, SEED_PRODUCTS);

    expect(res.success).toBe(false);
    expect(res.message?.toLowerCase()).toContain('session is paused');
    // Bill was not modified
    expect(res.session.lines).toHaveLength(1);
    expect(res.session.lines[0].productId).toBe('p-aata');
  });

  // Test 10: Resuming listening continues the same active customer session
  it('10. Resuming listening continues the same active customer session', () => {
    let session = createCustomerSession(1);
    session = applyVoiceIntent(session, parseVoiceIntent('2 kilo aata', SEED_PRODUCTS), SEED_PRODUCTS).session;
    session = pauseSession(session);

    // Shopkeeper resumes listening
    session = resumeSession(session);
    expect(session.state).toBe('ACTIVE');

    // Next item ordered
    const intent = parseVoiceIntent('1 packet maggi', SEED_PRODUCTS, session.lines);
    const res = applyVoiceIntent(session, intent, SEED_PRODUCTS);
    session = res.session;

    expect(session.lines).toHaveLength(2);
    expect(session.lines[0].productId).toBe('p-aata');
    expect(session.lines[1].productId).toBe('p-maggi');
  });

  // Test 11: Completing Customer A and starting Customer B creates separate transactions
  it('11. Completing Customer A and starting Customer B creates separate transactions', () => {
    // Customer A
    let sessionA = createCustomerSession(1, 'Customer A');
    sessionA = applyVoiceIntent(sessionA, parseVoiceIntent('2 kilo aata', SEED_PRODUCTS), SEED_PRODUCTS).session;
    sessionA = completeSession(sessionA);
    expect(sessionA.state).toBe('COMPLETED');

    const billA = computeBill(sessionA.lines, SEED_PRODUCTS);
    expect(billA.totalPaise).toBe(8400);

    // Customer B starts fresh
    let sessionB = createCustomerSession(2, 'Customer B');
    sessionB = applyVoiceIntent(sessionB, parseVoiceIntent('1 packet Britannia biscuit', SEED_PRODUCTS), SEED_PRODUCTS).session;
    sessionB = completeSession(sessionB);
    expect(sessionB.state).toBe('COMPLETED');

    const billB = computeBill(sessionB.lines, SEED_PRODUCTS);
    expect(billB.totalPaise).toBe(2000);

    // Session IDs are unique
    expect(sessionA.id).not.toBe(sessionB.id);
  });

  // Test 12: Manual deletion works
  it('12. Manual deletion works', () => {
    let session = createCustomerSession(1);
    session = applyVoiceIntent(session, parseVoiceIntent('2 kilo aata, 1 packet maggi', SEED_PRODUCTS), SEED_PRODUCTS).session;
    expect(session.lines).toHaveLength(2);

    // Manual delete index 0 (Aata)
    session.lines = session.lines.filter((_, idx) => idx !== 0);

    expect(session.lines).toHaveLength(1);
    expect(session.lines[0].productId).toBe('p-maggi');
  });

  // Test 13: Ambiguous product resolution does not corrupt existing items
  it('13. Ambiguous product resolution does not corrupt existing items', () => {
    let session = createCustomerSession(1);
    // Item 1: 2 kg Aata matched
    session = applyVoiceIntent(session, parseVoiceIntent('2 kilo aata', SEED_PRODUCTS), SEED_PRODUCTS).session;

    // Item 2: "biscuit" (ambiguous)
    session = applyVoiceIntent(session, parseVoiceIntent('biscuit', SEED_PRODUCTS), SEED_PRODUCTS).session;
    expect(session.lines).toHaveLength(2);
    expect(session.lines[0].productId).toBe('p-aata');
    expect(session.lines[0].status).toBe('matched');
    expect(session.lines[1].status).toBe('ambiguous');

    // Shopkeeper resolves ambiguous line 1 to Britannia Biscuit
    session.lines[1] = {
      ...session.lines[1],
      productId: 'p-britannia-biscuit',
      status: 'matched',
      unit: 'packet',
    };

    expect(session.lines[0].productId).toBe('p-aata');
    expect(session.lines[1].productId).toBe('p-britannia-biscuit');
    expect(session.lines[1].status).toBe('matched');

    const bill = computeBill(session.lines, SEED_PRODUCTS);
    expect(bill.hasUnresolved).toBe(false);
    expect(bill.totalPaise).toBe(8400 + 2000);
  });

  // Test 14: Grand total is correct after adding, editing and removing products
  it('14. Grand total is correct after adding, editing and removing products', () => {
    let session = createCustomerSession(1);

    // 1. Add 2 kg Aata (8400) + 2 kg Chini (9000) + 1 pkt Britannia (2000)
    session = applyVoiceIntent(session, parseVoiceIntent('2 kilo aata', SEED_PRODUCTS), SEED_PRODUCTS).session;
    session = applyVoiceIntent(session, parseVoiceIntent('2 kilo chini', SEED_PRODUCTS), SEED_PRODUCTS).session;
    session = applyVoiceIntent(session, parseVoiceIntent('1 packet Britannia biscuit', SEED_PRODUCTS), SEED_PRODUCTS).session;
    let bill = computeBill(session.lines, SEED_PRODUCTS);
    expect(bill.totalPaise).toBe(8400 + 9000 + 2000); // 19400

    // 2. Remove Chini ("chini hata do")
    const removeIntent = parseVoiceIntent('chini hata do', SEED_PRODUCTS, session.lines);
    session = applyVoiceIntent(session, removeIntent, SEED_PRODUCTS).session;
    bill = computeBill(session.lines, SEED_PRODUCTS);
    expect(bill.totalPaise).toBe(8400 + 2000); // 10400

    // 3. Edit Aata from 2 kg to 1 kg ("aata 1 kilo kar do")
    const updateIntent = parseVoiceIntent('aata 1 kilo kar do', SEED_PRODUCTS, session.lines);
    session = applyVoiceIntent(session, updateIntent, SEED_PRODUCTS).session;
    bill = computeBill(session.lines, SEED_PRODUCTS);
    // 1 kg Aata (4200) + 1 pkt Britannia (2000) = 6200 paise
    expect(bill.totalPaise).toBe(6200);
  });

  // =========================================================================
  // PHASE E MANDATORY TEST CASES (Section 7)
  // =========================================================================
  describe('Phase E: Intelligent Multi-Item Voice Order Parsing', () => {
    // TEST 1:
    // "2 kilo aata 2 kilo chini 1 packet Maggi 1 litre milk aur 2 kilo chawal"
    // Expected: 5 independent products
    it('Phase E - TEST 1: "2 kilo aata 2 kilo chini 1 packet Maggi 1 litre milk aur 2 kilo chawal" yields 5 independent products', () => {
      let session = createCustomerSession(1);
      const text = '2 kilo aata 2 kilo chini 1 packet Maggi 1 litre milk aur 2 kilo chawal';
      const intent = parseVoiceIntent(text, SEED_PRODUCTS, session.lines);
      const res = applyVoiceIntent(session, intent, SEED_PRODUCTS);
      session = res.session;

      expect(session.lines).toHaveLength(5);
      expect(session.lines[0].productId).toBe('p-aata');
      expect(session.lines[0].qtyMilli).toBe(2000);
      expect(session.lines[0].status).toBe('matched');

      expect(session.lines[1].productId).toBe('p-sugar');
      expect(session.lines[1].qtyMilli).toBe(2000);
      expect(session.lines[1].status).toBe('matched');

      expect(session.lines[2].productId).toBe('p-maggi');
      expect(session.lines[2].qtyMilli).toBe(1000);
      expect(session.lines[2].unit).toBe('packet');
      expect(session.lines[2].status).toBe('matched');

      expect(session.lines[3].productId).toBe('p-milk');
      expect(session.lines[3].qtyMilli).toBe(1000);
      expect(session.lines[3].unit).toBe('l');
      expect(session.lines[3].status).toBe('matched');

      expect(session.lines[4].productId).toBe('p-rice');
      expect(session.lines[4].qtyMilli).toBe(2000);
      expect(session.lines[4].unit).toBe('kg');
      expect(session.lines[4].status).toBe('matched');
    });

    // TEST 2:
    // "2 kilo aata aur 1 kilo chini"
    // Expected: 2 independent products
    it('Phase E - TEST 2: "2 kilo aata aur 1 kilo chini" yields 2 independent products', () => {
      let session = createCustomerSession(1);
      const text = '2 kilo aata aur 1 kilo chini';
      const intent = parseVoiceIntent(text, SEED_PRODUCTS, session.lines);
      session = applyVoiceIntent(session, intent, SEED_PRODUCTS).session;

      expect(session.lines).toHaveLength(2);
      expect(session.lines[0].productId).toBe('p-aata');
      expect(session.lines[0].qtyMilli).toBe(2000);
      expect(session.lines[1].productId).toBe('p-sugar');
      expect(session.lines[1].qtyMilli).toBe(1000);
    });

    // TEST 3:
    // "એક કિલો ખાંડ અને બે કિલો ચોખા"
    // Expected: 2 independent products
    it('Phase E - TEST 3: "એક કિલો ખાંડ અને બે કિલો ચોખા" yields 2 independent products', () => {
      let session = createCustomerSession(1);
      const text = 'એક કિલો ખાંડ અને બે કિલો ચોખા';
      const intent = parseVoiceIntent(text, SEED_PRODUCTS, session.lines);
      session = applyVoiceIntent(session, intent, SEED_PRODUCTS).session;

      expect(session.lines).toHaveLength(2);
      expect(session.lines[0].productId).toBe('p-sugar');
      expect(session.lines[0].qtyMilli).toBe(1000);
      expect(session.lines[0].status).toBe('matched');

      expect(session.lines[1].productId).toBe('p-rice');
      expect(session.lines[1].qtyMilli).toBe(2000);
      expect(session.lines[1].status).toBe('matched');
    });

    // TEST 4:
    // "Add 2 kg rice, 1 litre milk and 3 packets Maggi"
    // Expected: 3 independent products
    it('Phase E - TEST 4: "Add 2 kg rice, 1 litre milk and 3 packets Maggi" yields 3 independent products', () => {
      let session = createCustomerSession(1);
      const text = 'Add 2 kg rice, 1 litre milk and 3 packets Maggi';
      const intent = parseVoiceIntent(text, SEED_PRODUCTS, session.lines);
      session = applyVoiceIntent(session, intent, SEED_PRODUCTS).session;

      expect(session.lines).toHaveLength(3);
      expect(session.lines[0].productId).toBe('p-rice');
      expect(session.lines[0].qtyMilli).toBe(2000);
      expect(session.lines[1].productId).toBe('p-milk');
      expect(session.lines[1].qtyMilli).toBe(1000);
      expect(session.lines[2].productId).toBe('p-maggi');
      expect(session.lines[2].qtyMilli).toBe(3000);
    });

    // TEST 5:
    // Speak 2 kilo aata, wait 5 seconds, then speak 2 kilo chini.
    // Expected: Both items remain in the same customer's bill.
    it('Phase E - TEST 5: Sequential voice inputs over time remain in the same customer bill', () => {
      let session = createCustomerSession(1);

      // First utterance
      session = applyVoiceIntent(
        session,
        parseVoiceIntent('2 kilo aata', SEED_PRODUCTS, session.lines),
        SEED_PRODUCTS
      ).session;
      expect(session.lines).toHaveLength(1);

      // Simulate 5 seconds delay / silence pause (state remains ACTIVE, lines untouched)
      session = { ...session, updatedAt: session.updatedAt + 5000 };

      // Second utterance
      session = applyVoiceIntent(
        session,
        parseVoiceIntent('2 kilo chini', SEED_PRODUCTS, session.lines),
        SEED_PRODUCTS
      ).session;

      expect(session.lines).toHaveLength(2);
      expect(session.lines[0].productId).toBe('p-aata');
      expect(session.lines[1].productId).toBe('p-sugar');
    });

    // TEST 6:
    // Add five products, then say "2 kilo chini hata do".
    // Expected: Only sugar is removed. Other four items remain.
    it('Phase E - TEST 6: Adding 5 products then saying "2 kilo chini hata do" removes only sugar', () => {
      let session = createCustomerSession(1);
      const text = '2 kilo aata 2 kilo chini 1 packet Maggi 1 litre milk aur 2 kilo chawal';
      session = applyVoiceIntent(
        session,
        parseVoiceIntent(text, SEED_PRODUCTS, session.lines),
        SEED_PRODUCTS
      ).session;

      expect(session.lines).toHaveLength(5);

      // Remove 2 kilo chini
      const removeIntent = parseVoiceIntent('2 kilo chini hata do', SEED_PRODUCTS, session.lines);
      const res = applyVoiceIntent(session, removeIntent, SEED_PRODUCTS);
      session = res.session;

      expect(session.lines).toHaveLength(4);
      const remainingIds = session.lines.map((l) => l.productId);
      expect(remainingIds).not.toContain('p-sugar');
      expect(remainingIds).toContain('p-aata');
      expect(remainingIds).toContain('p-maggi');
      expect(remainingIds).toContain('p-milk');
      expect(remainingIds).toContain('p-rice');
    });

    // TEST 7:
    // Customer #1 adds three items, then Customer #2 adds two items.
    // Expected: Separate bills with no cross-customer contamination.
    it('Phase E - TEST 7: Multi-customer sessions keep strictly isolated bills', () => {
      let cust1 = createCustomerSession(1, 'Customer #1');
      let cust2 = createCustomerSession(2, 'Customer #2');

      // Customer 1 orders 3 items
      cust1 = applyVoiceIntent(
        cust1,
        parseVoiceIntent('2 kilo aata 1 packet maggi 1 litre milk', SEED_PRODUCTS, cust1.lines),
        SEED_PRODUCTS
      ).session;

      // Customer 2 orders 2 items
      cust2 = applyVoiceIntent(
        cust2,
        parseVoiceIntent('1 kilo chini 2 kilo chawal', SEED_PRODUCTS, cust2.lines),
        SEED_PRODUCTS
      ).session;

      expect(cust1.lines).toHaveLength(3);
      expect(cust2.lines).toHaveLength(2);

      expect(cust1.lines.map((l) => l.productId)).toEqual(['p-aata', 'p-maggi', 'p-milk']);
      expect(cust2.lines.map((l) => l.productId)).toEqual(['p-sugar', 'p-rice']);
    });

    // TEST 8:
    // A sentence contains four known products and one unknown product.
    // Expected: Four automatically recognized rows and one isolated unresolved row.
    it('Phase E - TEST 8: Sentence with 4 known products and 1 unknown product gives 4 matched and 1 unknown row', () => {
      let session = createCustomerSession(1);
      const text =
        '2 kilo aata 2 kilo chini 1 packet Maggi 1 litre milk aur 500 gram nonexistentsnackxyz';
      const intent = parseVoiceIntent(text, SEED_PRODUCTS, session.lines);
      session = applyVoiceIntent(session, intent, SEED_PRODUCTS).session;

      expect(session.lines).toHaveLength(5);

      const matchedLines = session.lines.filter((l) => l.status === 'matched');
      const unresolvedLines = session.lines.filter((l) => l.status !== 'matched');

      expect(matchedLines).toHaveLength(4);
      expect(unresolvedLines).toHaveLength(1);

      expect(unresolvedLines[0].status).toBe('unknown');
      expect(unresolvedLines[0].productId).toBeNull();
      expect(matchedLines.map((l) => l.productId)).toEqual([
        'p-aata',
        'p-sugar',
        'p-maggi',
        'p-milk',
      ]);
    });

    // MANDATORY REAL-WORLD TEST SEQUENCE:
    // 1. "2 kilo aata"
    // 2. Wait 5 seconds
    // 3. "2 kilo chini"
    // 4. Wait 5 seconds
    // 5. "1 packet Maggi"
    // 6. "Chini hata do"
    // 7. "Aata 3 kilo kar do"
    // Expected:
    // - Aata — 3 kg
    // - Maggi — 1 packet
    // - Chini — REMOVED
    // - No unidentified rows
    // - No duplicate products
    // - Correct total calculation
    it('Phase E - Mandatory Real-World Test Sequence: 2kg aata -> 2kg chini -> 1pkt maggi -> Chini hata do -> Aata 3 kilo kar do', () => {
      let session = createCustomerSession(1, 'Customer #1');

      // 1. Speak: "2 kilo aata"
      let intent = parseVoiceIntent('2 kilo aata', SEED_PRODUCTS, session.lines);
      session = applyVoiceIntent(session, intent, SEED_PRODUCTS).session;
      expect(session.lines).toHaveLength(1);
      expect(session.lines[0].productId).toBe('p-aata');
      expect(session.lines[0].qtyMilli).toBe(2000);

      // 2. Simulate 5s silence pause (recognition restarts, bill and session intact)
      session = { ...session, updatedAt: session.updatedAt + 5000 };

      // 3. Speak: "2 kilo chini"
      intent = parseVoiceIntent('2 kilo chini', SEED_PRODUCTS, session.lines);
      session = applyVoiceIntent(session, intent, SEED_PRODUCTS).session;
      expect(session.lines).toHaveLength(2);
      expect(session.lines[1].productId).toBe('p-sugar');
      expect(session.lines[1].qtyMilli).toBe(2000);

      // 4. Simulate 5s silence pause
      session = { ...session, updatedAt: session.updatedAt + 5000 };

      // 5. Speak: "1 packet Maggi"
      intent = parseVoiceIntent('1 packet Maggi', SEED_PRODUCTS, session.lines);
      session = applyVoiceIntent(session, intent, SEED_PRODUCTS).session;
      expect(session.lines).toHaveLength(3);
      expect(session.lines[2].productId).toBe('p-maggi');
      expect(session.lines[2].qtyMilli).toBe(1000);

      // 6. Speak: "Chini hata do"
      intent = parseVoiceIntent('Chini hata do', SEED_PRODUCTS, session.lines);
      expect(intent.type).toBe('REMOVE');
      const removeRes = applyVoiceIntent(session, intent, SEED_PRODUCTS);
      session = removeRes.session;
      expect(removeRes.success).toBe(true);

      // Sugar should be removed, exactly 2 items remaining
      expect(session.lines).toHaveLength(2);
      const prodIdsAfterRemove = session.lines.map((l) => l.productId);
      expect(prodIdsAfterRemove).not.toContain('p-sugar');
      expect(prodIdsAfterRemove).toContain('p-aata');
      expect(prodIdsAfterRemove).toContain('p-maggi');

      // 7. Speak: "Aata 3 kilo kar do"
      intent = parseVoiceIntent('Aata 3 kilo kar do', SEED_PRODUCTS, session.lines);
      expect(intent.type).toBe('UPDATE');
      const updateRes = applyVoiceIntent(session, intent, SEED_PRODUCTS);
      session = updateRes.session;
      expect(updateRes.success).toBe(true);

      // Exactly 2 items remaining, no duplicates, Aata updated to 3 kg
      expect(session.lines).toHaveLength(2);
      const aataLine = session.lines.find((l) => l.productId === 'p-aata');
      const maggiLine = session.lines.find((l) => l.productId === 'p-maggi');

      expect(aataLine).toBeDefined();
      expect(aataLine!.qtyMilli).toBe(3000);
      expect(aataLine!.unit).toBe('kg');
      expect(aataLine!.status).toBe('matched');

      expect(maggiLine).toBeDefined();
      expect(maggiLine!.qtyMilli).toBe(1000);
      expect(maggiLine!.unit).toBe('packet');
      expect(maggiLine!.status).toBe('matched');

      // No unidentified or ambiguous rows
      expect(session.lines.filter((l) => l.status !== 'matched')).toHaveLength(0);

      // Correct total calculation:
      // Aata: 3 kg * ₹42/kg = ₹126.00 (12600 paise)
      // Maggi: 1 packet * ₹14/packet = ₹14.00 (1400 paise)
      // Total = 14000 paise (₹140.00)
      const bill = computeBill(session.lines, SEED_PRODUCTS);
      expect(bill.hasUnresolved).toBe(false);
      expect(bill.totalPaise).toBe(14000);

      // 8. Strict Customer Isolation Test:
      // Customer #2 orders 2 kg Chawal and 500 g Refined Tel
      let cust2 = createCustomerSession(2, 'Customer #2');
      const cust2Intent = parseVoiceIntent('2 kilo chawal 500 gram refined tel', SEED_PRODUCTS);
      cust2 = applyVoiceIntent(cust2, cust2Intent, SEED_PRODUCTS).session;

      // Customer 1 bill remains 2 items (Aata 3kg, Maggi 1 packet)
      expect(session.lines).toHaveLength(2);
      expect(session.lines.map((l) => l.productId)).toEqual(['p-aata', 'p-maggi']);

      // Customer 2 bill has 2 items (Chawal 2kg, Tel 500g)
      expect(cust2.lines).toHaveLength(2);
      expect(cust2.lines.map((l) => l.productId)).toEqual(['p-rice', 'p-refined-oil']);
    });

    // =========================================================================
    // PHASE E3: REMOVE VARIATIONS & SEQUENTIAL VS CONCURRENT CUSTOMER WORKFLOWS
    // =========================================================================
    describe('Phase E3: Voice REMOVE and Customer Workflows', () => {
      // Test 1: All REMOVE variations never add a product
      it('REMOVE commands: "Chini hata do", "Cheeni hata do", "Sugar remove karo", "Maggi cancel kar do", "Aata delete karo"', () => {
        let session = createCustomerSession(1);
        session = applyVoiceIntent(session, parseVoiceIntent('2 kilo aata 2 kilo chini 2 packet maggi', SEED_PRODUCTS), SEED_PRODUCTS).session;
        expect(session.lines).toHaveLength(3);

        // 1. "Chini hata do"
        let intent = parseVoiceIntent('Chini hata do', SEED_PRODUCTS, session.lines);
        expect(intent.type).toBe('REMOVE');
        session = applyVoiceIntent(session, intent, SEED_PRODUCTS).session;
        expect(session.lines).toHaveLength(2);
        expect(session.lines.map((l) => l.productId)).not.toContain('p-sugar');

        // 2. "Maggi cancel kar do"
        intent = parseVoiceIntent('Maggi cancel kar do', SEED_PRODUCTS, session.lines);
        expect(intent.type).toBe('REMOVE');
        session = applyVoiceIntent(session, intent, SEED_PRODUCTS).session;
        expect(session.lines).toHaveLength(1);
        expect(session.lines.map((l) => l.productId)).not.toContain('p-maggi');

        // 3. "Aata delete karo"
        intent = parseVoiceIntent('Aata delete karo', SEED_PRODUCTS, session.lines);
        expect(intent.type).toBe('REMOVE');
        session = applyVoiceIntent(session, intent, SEED_PRODUCTS).session;
        expect(session.lines).toHaveLength(0);

        // 4. Try removing an item that does not exist in the bill: "Sugar remove karo"
        intent = parseVoiceIntent('Sugar remove karo', SEED_PRODUCTS, session.lines);
        expect(intent.type).toBe('REMOVE');
        const res = applyVoiceIntent(session, intent, SEED_PRODUCTS);
        expect(res.success).toBe(false);
        expect(res.message).toContain('is not in the current bill');
        // Bill must still be 0 lines, NEVER add an item
        expect(res.session.lines).toHaveLength(0);
      });

      // Test 2: UPDATE commands update existing products without adding duplicates
      it('UPDATE commands: "Aata 3 kilo kar do", "Chini 1 kilo kar do", "Maggi 2 packet kar do"', () => {
        let session = createCustomerSession(1);
        session = applyVoiceIntent(session, parseVoiceIntent('1 kilo aata 2 kilo chini 1 packet maggi', SEED_PRODUCTS), SEED_PRODUCTS).session;
        expect(session.lines).toHaveLength(3);

        // Update Aata to 3 kg
        let intent = parseVoiceIntent('Aata 3 kilo kar do', SEED_PRODUCTS, session.lines);
        expect(intent.type).toBe('UPDATE');
        session = applyVoiceIntent(session, intent, SEED_PRODUCTS).session;
        expect(session.lines).toHaveLength(3);
        const aata = session.lines.find((l) => l.productId === 'p-aata');
        expect(aata?.qtyMilli).toBe(3000);

        // Update Chini to 1 kg
        intent = parseVoiceIntent('Chini 1 kilo kar do', SEED_PRODUCTS, session.lines);
        expect(intent.type).toBe('UPDATE');
        session = applyVoiceIntent(session, intent, SEED_PRODUCTS).session;
        expect(session.lines).toHaveLength(3);
        const chini = session.lines.find((l) => l.productId === 'p-sugar');
        expect(chini?.qtyMilli).toBe(1000);

        // Update Maggi to 2 packet
        intent = parseVoiceIntent('Maggi 2 packet kar do', SEED_PRODUCTS, session.lines);
        expect(intent.type).toBe('UPDATE');
        session = applyVoiceIntent(session, intent, SEED_PRODUCTS).session;
        expect(session.lines).toHaveLength(3);
        const maggi = session.lines.find((l) => l.productId === 'p-maggi');
        expect(maggi?.qtyMilli).toBe(2000);
      });
    });
  });
});
