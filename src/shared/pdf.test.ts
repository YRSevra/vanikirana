import { describe, it, expect } from 'vitest';
import { generateInvoicePdf, generateThermalReceiptText, InvoiceData } from './pdf';

describe('PDF Invoice Generator', () => {
  const sampleInvoice: InvoiceData = {
    id: 'tx_test_101',
    storeName: 'Shree Ganesh Kirana',
    storeTagline: 'Smart Kirana & Daily Grocery Provisions',
    createdAt: '2026-11-29T10:00:00.000Z',
    language: 'hi',
    transcript: '2 kilo aata aur ek litre refined tel',
    totalPaise: 24400,
    itemCount: 2,
    lines: [
      { name: 'Aata', qtyMilli: 2000, unit: 'kg', unitPricePaise: 4200, lineTotalPaise: 8400 },
      { name: 'Refined Oil', qtyMilli: 1000, unit: 'l', unitPricePaise: 16000, lineTotalPaise: 16000 },
    ],
  };

  it('generates a valid binary PDF with PDF-1.4 header and trailer', () => {
    const bytes = generateInvoicePdf(sampleInvoice);
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.length).toBeGreaterThan(1000);

    // Convert first 8 bytes to ASCII
    const header = String.fromCharCode(...bytes.slice(0, 8));
    expect(header).toBe('%PDF-1.4');

    // Convert last 20 bytes to ASCII
    const tail = String.fromCharCode(...bytes.slice(bytes.length - 20));
    expect(tail).toContain('%%EOF');
  });

  it('contains expected store details and transaction ID in PDF stream', () => {
    const bytes = generateInvoicePdf(sampleInvoice);
    const content = String.fromCharCode(...bytes);

    expect(content).toContain('SHREE GANESH KIRANA');
    expect(content).toContain('tx_test_101');
    expect(content).toContain('TAX INVOICE');
    expect(content).toContain('Aata');
    expect(content).toContain('Refined Oil');
    expect(content).toContain('GRAND TOTAL');
  });

  it('handles multi-page bills when item count exceeds single page limit', () => {
    const longLines = Array.from({ length: 25 }, (_, i) => ({
      name: `Kirana Product ${i + 1}`,
      qtyMilli: 1000,
      unit: 'kg',
      unitPricePaise: 5000,
      lineTotalPaise: 5000,
    }));

    const multiPageInvoice: InvoiceData = {
      ...sampleInvoice,
      id: 'tx_long_order',
      itemCount: 25,
      totalPaise: 25 * 5000,
      lines: longLines,
    };

    const bytes = generateInvoicePdf(multiPageInvoice);
    const content = String.fromCharCode(...bytes);

    expect(content).toContain('/Count 2'); // 2 pages
    expect(content).toContain('Page 1 of 2');
    expect(content).toContain('Page 2 of 2');
  });

  it('validates byte-exact xref table offsets and startxref pointer', () => {
    const bytes = generateInvoicePdf(sampleInvoice);
    const content = Buffer.from(bytes).toString('latin1');

    // Extract startxref
    const match = content.match(/startxref\s+(\d+)\s+%%EOF/);
    expect(match).not.toBeNull();
    const startxref = parseInt(match![1], 10);

    // Verify startxref points directly to 'xref\n'
    expect(content.substring(startxref, startxref + 5)).toBe('xref\n');

    // Parse xref section
    const xrefSection = content.substring(startxref);
    const lines = xrefSection.split('\n');
    let inXref = false;

    for (const line of lines) {
      if (line.startsWith('xref')) {
        inXref = true;
        continue;
      }
      if (line.startsWith('trailer')) {
        break;
      }
      const objMatch = line.match(/^(\d{10})\s+(\d{5})\s+([nf])/);
      if (objMatch) {
        const offset = parseInt(objMatch[1], 10);
        const type = objMatch[3];
        if (type === 'n') {
          // In-use object offset must match '<id> 0 obj'
          const target = content.substring(offset, offset + 15);
          expect(target).toMatch(/^\d+\s+0\s+obj/);
        }
      }
    }
  });

  it('generates a structured 80mm thermal receipt', () => {
    const receipt = generateThermalReceiptText(sampleInvoice);

    expect(receipt).toContain('SHREE GANESH KIRANA');
    expect(receipt).toContain('tx_test_101');
    expect(receipt).toContain('Aata (2 kg)');
    expect(receipt).toContain('84.00');
    expect(receipt).toContain('Refined Oil (1 l)');
    expect(receipt).toContain('160.00');
    expect(receipt).toContain('GRAND TOTAL:');
    expect(receipt).toContain('Rs. 244.00');
    expect(receipt).toContain('Thank you! Visit again!');
  });
});
