import { generateInvoicePdf, InvoiceData } from '../../shared/pdf';

/**
 * Triggers an instant in-browser PDF download for an invoice.
 */
export function downloadInvoicePdf(data: InvoiceData, filename?: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const bytes = generateInvoicePdf(data);
  const blob = new Blob([bytes as any], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || `VaniKirana_Bill_${data.id}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
