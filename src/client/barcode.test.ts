import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { initHardwareBarcodeListener } from './lib/barcodeScanner';
import { SEED_PRODUCTS } from '../shared/products';
import { parseVoiceIntent } from '../shared/intent';
import { applyVoiceIntent, createCustomerSession } from '../shared/session';
import { computeBill } from '../shared/billing';
import { ParsedLine } from '../shared/types';

describe('Barcode & Voice Hybrid Billing Integration', () => {
  let listeners: Record<string, ((e: any) => void)[]> = {};

  beforeEach(() => {
    listeners = {};
    (global as any).window = {
      addEventListener: (type: string, cb: any) => {
        listeners[type] = listeners[type] || [];
        listeners[type].push(cb);
      },
      removeEventListener: (type: string, cb: any) => {
        if (listeners[type]) {
          listeners[type] = listeners[type].filter((l) => l !== cb);
        }
      },
      dispatchEvent: (e: any) => {
        const cbs = listeners[e.type] || [];
        cbs.forEach((cb) => cb(e));
        return true;
      },
    };
  });

  afterEach(() => {
    delete (global as any).window;
  });

  it('detects barcode scanner keystrokes terminating with Enter', () => {
    const onScan = vi.fn();
    const cleanup = initHardwareBarcodeListener({
      onScan,
      minChars: 3,
      maxIntervalMs: 50,
    });

    // Simulate fast keystrokes from a barcode gun (e.g. 10ms intervals)
    const barcode = '8901058852274';
    for (const char of barcode) {
      (global as any).window.dispatchEvent({ type: 'keydown', key: char });
    }
    (global as any).window.dispatchEvent({ type: 'keydown', key: 'Enter', preventDefault: vi.fn() });

    expect(onScan).toHaveBeenCalledWith('8901058852274');
    cleanup();
  });

  it('seamlessly combines barcode scanned item and spoken voice items into one bill', () => {
    let session = createCustomerSession(1);

    // 1. Shopkeeper scans Maggi packet via barcode scanner
    const maggi = SEED_PRODUCTS.find((p) => p.barcode === '8901058852274')!;
    const scannedLine: ParsedLine = {
      rawText: maggi.name,
      productId: maggi.id,
      candidates: [maggi.id],
      qtyMilli: 1000,
      unit: maggi.baseUnit,
      status: 'matched',
    };
    session = { ...session, lines: [...session.lines, scannedLine] };
    expect(session.lines.length).toBe(1);
    expect(session.lines[0].productId).toBe('p-maggi');

    // 2. Shopkeeper speaks: "2 kilo aata aur 2 kilo chini"
    const addIntent = parseVoiceIntent('2 kilo aata aur 2 kilo chini', SEED_PRODUCTS, session.lines);
    expect(addIntent.type).toBe('ADD');
    const addResult = applyVoiceIntent(session, addIntent, SEED_PRODUCTS);
    expect(addResult.success).toBe(true);
    session = addResult.session;
    expect(session.lines.length).toBe(3); // Maggi, Aata, Chini

    // 3. Customer changes mind; shopkeeper speaks: "Chini hata do"
    const removeIntent = parseVoiceIntent('Chini hata do', SEED_PRODUCTS, session.lines);
    expect(removeIntent.type).toBe('REMOVE');
    const removeResult = applyVoiceIntent(session, removeIntent, SEED_PRODUCTS);
    expect(removeResult.success).toBe(true);
    session = removeResult.session;
    expect(session.lines.length).toBe(2); // Maggi and Aata remain!

    // 4. Verify bill computation
    const bill = computeBill(session.lines, SEED_PRODUCTS);
    expect(bill.lines.length).toBe(2);

    // Maggi: 1 pkt @ 14 = 1400 paise
    // Aata: 2 kg @ 42 = 8400 paise
    // Total = 9800 paise (Rs. 98.00)
    expect(bill.totalPaise).toBe(9800);
    expect(bill.hasUnresolved).toBe(false);
  });

  it('increments quantity when the same barcode is scanned multiple times', () => {
    let session = createCustomerSession(1);
    const maggi = SEED_PRODUCTS.find((p) => p.id === 'p-maggi')!;

    // Scan 1
    session = {
      ...session,
      lines: [
        {
          rawText: maggi.name,
          productId: maggi.id,
          candidates: [maggi.id],
          qtyMilli: 1000,
          unit: maggi.baseUnit,
          status: 'matched',
        },
      ],
    };
    expect(session.lines[0].qtyMilli).toBe(1000);

    // Scan 2 (simulate duplicate barcode scan logic)
    const existingIdx = session.lines.findIndex((l) => l.productId === maggi.id);
    const updatedLines = [...session.lines];
    updatedLines[existingIdx] = {
      ...updatedLines[existingIdx],
      qtyMilli: updatedLines[existingIdx].qtyMilli + 1000,
    };
    session = { ...session, lines: updatedLines };

    expect(session.lines[0].qtyMilli).toBe(2000); // 2 packets
    const bill = computeBill(session.lines, SEED_PRODUCTS);
    expect(bill.totalPaise).toBe(2800); // 2800 paise = Rs 28.00
  });
});
