// VaniKirana — Pure TypeScript PDF Invoice & Thermal Receipt Generator
// Zero external dependencies. Generates valid PDF-1.4 documents.

export interface InvoiceLineItem {
  name: string;
  qtyMilli: number;
  unit: string;
  unitPricePaise: number;
  lineTotalPaise: number;
}

export interface InvoiceData {
  id: string;
  storeName?: string;
  storeTagline?: string;
  storeAddress?: string;
  storePhone?: string;
  createdAt: string;
  language: string;
  transcript?: string;
  totalPaise: number;
  itemCount: number;
  lines: InvoiceLineItem[];
}

function escapePdfText(str: string): string {
  return str.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function formatPaiseToRs(paise: number): string {
  const r = Math.floor(paise / 100);
  const p = paise % 100;
  return `Rs. ${r}.${p.toString().padStart(2, '0')}`;
}

/**
 * Generates an A4 PDF Invoice compliant with PDF-1.4 standard.
 * Returns binary Uint8Array suitable for Node.js Buffers or Browser Blobs.
 */
export function generateInvoicePdf(data: InvoiceData): Uint8Array {
  const storeName = data.storeName || 'SHREE GANESH KIRANA';
  const storeTagline = data.storeTagline || 'Smart Kirana & Daily Grocery Provisions';
  const storeAddress = data.storeAddress || 'Station Road, Main Bazar, Anand, Gujarat';
  const storePhone = data.storePhone || '+91 98765 43210';

  // Items per page: ~11 items on page 1 (has store header & metadata), ~18 on later pages
  const itemsPerPageFirst = 11;
  const itemsPerPageOther = 18;

  const pagesData: InvoiceLineItem[][] = [];
  let remaining = [...data.lines];
  if (remaining.length <= itemsPerPageFirst) {
    pagesData.push(remaining);
  } else {
    pagesData.push(remaining.slice(0, itemsPerPageFirst));
    remaining = remaining.slice(itemsPerPageFirst);
    while (remaining.length > 0) {
      pagesData.push(remaining.slice(0, itemsPerPageOther));
      remaining = remaining.slice(itemsPerPageOther);
    }
  }

  const totalPages = Math.max(1, pagesData.length);
  const pageStreams: string[] = [];

  let formattedDate: string;
  try {
    const d = new Date(data.createdAt);
    formattedDate = d.toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    formattedDate = data.createdAt;
  }

  const width = 595.28;
  const height = 841.89;

  pagesData.forEach((pageItems, pageIdx) => {
    let s = '';

    // Header Bar: Deep Kirana Green (#0B5D3B = 0.043, 0.365, 0.231)
    s += 'q\n';
    s += '0.043 0.365 0.231 rg\n';
    s += `0 ${height - 75} ${width} 75 re f\n`;

    // Accent line: Emerald (#10B981 = 0.063, 0.725, 0.506)
    s += '0.063 0.725 0.506 rg\n';
    s += `0 ${height - 78} ${width} 3 re f\n`;
    s += 'Q\n';

    // Store Title & Tagline
    s += 'BT\n';
    s += '/F2 19 Tf\n';
    s += '1 1 1 rg\n';
    s += `40 ${height - 40} Td\n`;
    s += `(${escapePdfText(storeName.toUpperCase())}) Tj\n`;
    s += 'ET\n';

    s += 'BT\n';
    s += '/F1 8.5 Tf\n';
    s += '0.8 0.95 0.85 rg\n';
    s += `40 ${height - 56} Td\n`;
    s += `(${escapePdfText(`${storeTagline} | ${storeAddress} | Ph: ${storePhone}`)}) Tj\n`;
    s += 'ET\n';

    // Top Right Invoice Label
    s += 'BT\n';
    s += '/F2 12 Tf\n';
    s += '1 1 1 rg\n';
    s += `430 ${height - 38} Td\n`;
    s += '(TAX INVOICE) Tj\n';
    s += 'ET\n';

    s += 'BT\n';
    s += '/F1 8 Tf\n';
    s += '0.8 0.95 0.85 rg\n';
    s += `430 ${height - 54} Td\n`;
    s += `(Page ${pageIdx + 1} of ${totalPages}) Tj\n`;
    s += 'ET\n';

    // Transaction Metadata Box
    let y = height - 98;
    s += 'q\n';
    s += '0.96 0.97 0.96 rg\n';
    s += `40 ${y - 45} 515 45 re f\n`;
    s += '0.85 0.88 0.85 RG\n';
    s += '0.75 w\n';
    s += `40 ${y - 45} 515 45 re s\n`;
    s += 'Q\n';

    s += 'BT\n';
    s += '/F2 9 Tf\n';
    s += '0.2 0.25 0.2 rg\n';
    s += `50 ${y - 18} Td\n`;
    s += '(Invoice / Tx ID:) Tj\n';
    s += '/F1 9 Tf\n';
    s += ` 6 Td (${escapePdfText(data.id)}) Tj\n`;
    s += 'ET\n';

    s += 'BT\n';
    s += '/F2 9 Tf\n';
    s += '0.2 0.25 0.2 rg\n';
    s += `50 ${y - 34} Td\n`;
    s += '(Date & Time:) Tj\n';
    s += '/F1 9 Tf\n';
    s += ` 6 Td (${escapePdfText(formattedDate)}) Tj\n`;
    s += 'ET\n';

    s += 'BT\n';
    s += '/F2 9 Tf\n';
    s += '0.2 0.25 0.2 rg\n';
    s += `320 ${y - 18} Td\n`;
    s += '(Order Mode:) Tj\n';
    s += '/F1 9 Tf\n';
    s += ` 6 Td (Voice Assistant [${data.language.toUpperCase()}]) Tj\n`;
    s += 'ET\n';

    s += 'BT\n';
    s += '/F2 9 Tf\n';
    s += '0.2 0.25 0.2 rg\n';
    s += `320 ${y - 34} Td\n`;
    s += '(Total Items:) Tj\n';
    s += '/F1 9 Tf\n';
    s += ` 6 Td (${data.itemCount} items) Tj\n`;
    s += 'ET\n';

    // Table Header
    y -= 62;
    s += 'q\n';
    s += '0.043 0.365 0.231 rg\n';
    s += `40 ${y - 20} 515 20 re f\n`;
    s += 'Q\n';

    s += 'BT\n';
    s += '/F2 9 Tf\n';
    s += '1 1 1 rg\n';
    s += `48 ${y - 14} Td (#) Tj\n`;
    s += `75 ${y - 14} Td (Item Description) Tj\n`;
    s += `270 ${y - 14} Td (Qty & Unit) Tj\n`;
    s += `375 ${y - 14} Td (Rate (Rs.)) Tj\n`;
    s += `475 ${y - 14} Td (Total (Rs.)) Tj\n`;
    s += 'ET\n';

    // Table Rows
    y -= 20;
    const startIndex = pageIdx === 0 ? 0 : itemsPerPageFirst + (pageIdx - 1) * itemsPerPageOther;

    pageItems.forEach((item, itemIdx) => {
      const globalIdx = startIndex + itemIdx + 1;
      const isEven = itemIdx % 2 === 0;

      if (isEven) {
        s += 'q\n';
        s += '0.98 0.985 0.98 rg\n';
        s += `40 ${y - 20} 515 20 re f\n`;
        s += 'Q\n';
      }

      s += 'q\n';
      s += '0.9 0.92 0.9 RG\n';
      s += '0.5 w\n';
      s += `40 ${y - 20} m 555 ${y - 20} l s\n`;
      s += 'Q\n';

      const qtyDisplay = `${item.qtyMilli / 1000} ${item.unit}`;
      const rateDisplay = (item.unitPricePaise / 100).toFixed(2);
      const totalDisplay = (item.lineTotalPaise / 100).toFixed(2);

      s += 'BT\n';
      s += '/F1 9 Tf\n';
      s += '0.15 0.15 0.15 rg\n';
      s += `48 ${y - 14} Td (${globalIdx}) Tj\n`;
      s += '/F2 9 Tf\n';
      s += `75 ${y - 14} Td (${escapePdfText(item.name)}) Tj\n`;
      s += '/F1 9 Tf\n';
      s += `270 ${y - 14} Td (${escapePdfText(qtyDisplay)}) Tj\n`;
      s += `385 ${y - 14} Td (${rateDisplay}) Tj\n`;
      s += '/F2 9 Tf\n';
      s += `485 ${y - 14} Td (${totalDisplay}) Tj\n`;
      s += 'ET\n';

      y -= 20;
    });

    // Summary Box on Last Page
    if (pageIdx === totalPages - 1) {
      y -= 15;
      s += 'q\n';
      s += '0.95 0.97 0.95 rg\n';
      s += `330 ${y - 48} 225 48 re f\n`;
      s += '0.043 0.365 0.231 RG\n';
      s += '1.5 w\n';
      s += `330 ${y - 48} 225 48 re s\n`;
      s += 'Q\n';

      s += 'BT\n';
      s += '/F1 9 Tf\n';
      s += '0.3 0.3 0.3 rg\n';
      s += `345 ${y - 20} Td (Subtotal:) Tj\n`;
      s += `455 ${y - 20} Td (${formatPaiseToRs(data.totalPaise)}) Tj\n`;
      s += 'ET\n';

      s += 'BT\n';
      s += '/F2 12 Tf\n';
      s += '0.043 0.365 0.231 rg\n';
      s += `345 ${y - 39} Td (GRAND TOTAL:) Tj\n`;
      s += `455 ${y - 39} Td (${formatPaiseToRs(data.totalPaise)}) Tj\n`;
      s += 'ET\n';

      if (data.transcript) {
        s += 'BT\n';
        s += '/F2 8 Tf\n';
        s += '0.4 0.45 0.4 rg\n';
        s += `40 ${y - 20} Td (Spoken Audio Order Transcript:) Tj\n`;
        s += '/F1 8 Tf\n';
        s += '0.25 0.25 0.25 rg\n';
        s += `40 ${y - 34} Td ("${escapePdfText(data.transcript.slice(0, 85))}") Tj\n`;
        s += 'ET\n';
      }

      y -= 65;
    }

    // Footer
    const footerY = 32;
    s += 'q\n';
    s += '0.85 0.88 0.85 RG\n';
    s += '0.5 w\n';
    s += `40 ${footerY + 18} m 555 ${footerY + 18} l s\n`;
    s += 'Q\n';

    s += 'BT\n';
    s += '/F2 9 Tf\n';
    s += '0.043 0.365 0.231 rg\n';
    s += `40 ${footerY + 6} Td (Thank you for shopping with Shree Ganesh Kirana!) Tj\n`;
    s += 'ET\n';

    s += 'BT\n';
    s += '/F1 7.5 Tf\n';
    s += '0.45 0.45 0.45 rg\n';
    s += `40 ${footerY - 6} Td (Verified with pure integer math. Powered by VaniKirana Assistant.) Tj\n`;
    s += `495 ${footerY - 6} Td (Page ${pageIdx + 1} of ${totalPages}) Tj\n`;
    s += 'ET\n';

    pageStreams.push(s);
  });

  // Construct PDF structure
  const pdfParts: string[] = [];
  const byteOffsets: number[] = [];

  const addPart = (part: string) => {
    pdfParts.push(part);
  };

  addPart('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

  const catalogIdx = 1;
  const pagesIdx = 2;
  const fontF1Idx = 3;
  const fontF2Idx = 4;
  const fontF3Idx = 5;

  let currentIdx = 6;
  const pageIdxList: number[] = [];
  const streamIdxList: number[] = [];

  for (let i = 0; i < totalPages; i++) {
    pageIdxList.push(currentIdx++);
    streamIdxList.push(currentIdx++);
  }

  const objectsMap = new Map<number, string>();
  objectsMap.set(catalogIdx, `<< /Type /Catalog /Pages ${pagesIdx} 0 R >>`);

  const kidsStr = pageIdxList.map((id) => `${id} 0 R`).join(' ');
  objectsMap.set(pagesIdx, `<< /Type /Pages /Kids [${kidsStr}] /Count ${totalPages} >>`);

  objectsMap.set(fontF1Idx, `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>`);
  objectsMap.set(fontF2Idx, `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>`);
  objectsMap.set(fontF3Idx, `<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>`);

  for (let i = 0; i < totalPages; i++) {
    const pId = pageIdxList[i];
    const sId = streamIdxList[i];
    const streamContent = pageStreams[i];
    const streamLen = strByteLen(streamContent);

    objectsMap.set(
      pId,
      `<< /Type /Page /Parent ${pagesIdx} 0 R /MediaBox [0 0 595.28 841.89] /Contents ${sId} 0 R /Resources << /Font << /F1 ${fontF1Idx} 0 R /F2 ${fontF2Idx} 0 R /F3 ${fontF3Idx} 0 R >> >> >>`
    );

    objectsMap.set(sId, `<< /Length ${streamLen} >>\nstream\n${streamContent}\nendstream`);
  }

  let runningOffset = strByteLen(pdfParts[0]);
  const totalObjectsCount = currentIdx - 1;

  for (let id = 1; id <= totalObjectsCount; id++) {
    byteOffsets[id] = runningOffset;
    const objStr = `${id} 0 obj\n${objectsMap.get(id)}\nendobj\n`;
    addPart(objStr);
    runningOffset += strByteLen(objStr);
  }

  const startXref = runningOffset;

  let xrefStr = `xref\n0 ${totalObjectsCount + 1}\n`;
  xrefStr += '0000000000 65535 f \n';
  for (let id = 1; id <= totalObjectsCount; id++) {
    const off = byteOffsets[id].toString().padStart(10, '0');
    xrefStr += `${off} 00000 n \n`;
  }

  xrefStr += `trailer\n<< /Size ${totalObjectsCount + 1} /Root ${catalogIdx} 0 R >>\nstartxref\n${startXref}\n%%EOF\n`;
  addPart(xrefStr);

  const fullPdfString = pdfParts.join('');
  return stringToUint8Array(fullPdfString);
}

function strByteLen(str: string): number {
  let len = 0;
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code <= 0x7f) len += 1;
    else if (code <= 0x7ff) len += 2;
    else if (code <= 0xffff) len += 3;
    else len += 4;
  }
  return len;
}

function stringToUint8Array(str: string): Uint8Array {
  const arr = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) {
    arr[i] = str.charCodeAt(i) & 0xff;
  }
  return arr;
}

/**
 * Generates an 80mm thermal receipt plain text representation.
 * Standard 80mm receipt printers typically support 42-48 columns in font A.
 */
export function generateThermalReceiptText(data: InvoiceData): string {
  const storeName = (data.storeName || 'SHREE GANESH KIRANA').toUpperCase();
  const width = 42;
  const divider = '-'.repeat(width);
  const doubleDivider = '='.repeat(width);

  const padCenter = (str: string, w: number) => {
    const pad = Math.max(0, w - str.length);
    const left = Math.floor(pad / 2);
    return ' '.repeat(left) + str + ' '.repeat(pad - left);
  };

  const padBetween = (left: string, right: string, w: number) => {
    const space = Math.max(1, w - left.length - right.length);
    return left + ' '.repeat(space) + right;
  };

  let out = '';
  out += padCenter(storeName, width) + '\n';
  out += padCenter('Kirana & Daily Provisions', width) + '\n';
  out += padCenter('Anand, Gujarat | Ph: 9876543210', width) + '\n';
  out += doubleDivider + '\n';
  out += padBetween('Bill No:', data.id, width) + '\n';

  let dateStr: string;
  try {
    dateStr = new Date(data.createdAt).toLocaleDateString('en-IN') + ' ' + new Date(data.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    dateStr = data.createdAt;
  }
  out += padBetween('Date:', dateStr, width) + '\n';
  out += padBetween('Mode:', `Voice (${data.language.toUpperCase()})`, width) + '\n';
  out += divider + '\n';
  out += padBetween('ITEM (QTY)', 'AMOUNT (Rs)', width) + '\n';
  out += divider + '\n';

  data.lines.forEach((l) => {
    const qtyStr = `${l.qtyMilli / 1000} ${l.unit}`;
    const leftText = `${l.name} (${qtyStr})`;
    const rightText = (l.lineTotalPaise / 100).toFixed(2);

    if (leftText.length + rightText.length + 1 > width) {
      out += leftText + '\n';
      out += ' '.repeat(Math.max(0, width - rightText.length)) + rightText + '\n';
    } else {
      out += padBetween(leftText, rightText, width) + '\n';
    }
  });

  out += divider + '\n';
  out += padBetween(`Total Items: ${data.itemCount}`, `Rs. ${(data.totalPaise / 100).toFixed(2)}`, width) + '\n';
  out += doubleDivider + '\n';
  out += padBetween('GRAND TOTAL:', `Rs. ${(data.totalPaise / 100).toFixed(2)}`, width) + '\n';
  out += doubleDivider + '\n';
  if (data.transcript) {
    out += `Voice Note: "${data.transcript.slice(0, 38)}"\n`;
    out += divider + '\n';
  }
  out += padCenter('Thank you! Visit again!', width) + '\n';
  out += padCenter('Powered by VaniKirana', width) + '\n';
  out += '\n\n';

  return out;
}
