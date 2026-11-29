import { describe, it, expect } from 'vitest';
import { formatBillAnnouncement } from './lib/speechSynthesis';
import { Bill } from '../shared/types';

describe('Speech Synthesis Bill Announcements', () => {
  const sampleBill: Bill = {
    lines: [
      {
        productId: 'p-aata',
        name: 'Aata',
        qtyMilli: 2000,
        unit: 'kg',
        unitPricePaise: 4200,
        lineTotalPaise: 8400,
      },
      {
        productId: 'p-britannia-biscuit',
        name: 'Britannia Biscuit',
        qtyMilli: 1000,
        unit: 'packet',
        unitPricePaise: 2000,
        lineTotalPaise: 2000,
      },
      {
        productId: 'p-refined-oil',
        name: 'Refined Oil',
        qtyMilli: 500,
        unit: 'kg',
        unitPricePaise: 16000,
        lineTotalPaise: 8000,
      },
    ],
    totalPaise: 18400,
    hasUnresolved: false,
  };

  it('generates Hindi announcement for Golden Order', () => {
    const text = formatBillAnnouncement(sampleBill, 'hi-IN');
    expect(text).toContain('कुल बिल 184 रुपये हुआ');
    expect(text).toContain('Aata, 2 kg, 84 रुपये');
    expect(text).toContain('Britannia Biscuit, 1 packet, 20 रुपये');
    expect(text).toContain('Refined Oil, 0.5 kg, 80 रुपये');
  });

  it('generates Gujarati announcement for Golden Order', () => {
    const text = formatBillAnnouncement(sampleBill, 'gu-IN');
    expect(text).toContain('કુલ બિલ 184 રૂપિયા થયું');
    expect(text).toContain('Aata, 2 kg, 84 રૂપિયા');
  });

  it('generates English announcement for Golden Order', () => {
    const text = formatBillAnnouncement(sampleBill, 'en-IN');
    expect(text).toContain('Total bill is ₹184');
    expect(text).toContain('Aata, 2 kg, 84 rupees');
  });
});
