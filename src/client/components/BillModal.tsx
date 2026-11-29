import React, { useState } from 'react';
import {
  X,
  Printer,
  Download,
  FileText,
  Receipt,
  Store,
  Clock,
  CheckCircle2,
  Phone,
  MapPin,
} from 'lucide-react';
import { downloadInvoicePdf } from '../lib/pdfClient';

export interface StoredTx {
  id: string;
  transcript: string;
  language: string;
  totalPaise: number;
  itemCount: number;
  lines: Array<{
    productId: string;
    name: string;
    qtyMilli: number;
    unit: string;
    unitPricePaise: number;
    lineTotalPaise: number;
  }>;
  createdAt: string;
}

interface BillModalProps {
  transaction: StoredTx | null;
  onClose: () => void;
  initialFormat?: 'a4' | 'thermal';
}

export const BillModal: React.FC<BillModalProps> = ({
  transaction,
  onClose,
  initialFormat = 'a4',
}) => {
  const [format, setFormat] = useState<'a4' | 'thermal'>(initialFormat);

  if (!transaction) return null;

  const formatRupees = (paise: number) => `₹${(paise / 100).toFixed(2)}`;

  let formattedDate: string;
  let formattedTime: string;
  try {
    const d = new Date(transaction.createdAt);
    formattedDate = d.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    formattedTime = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    formattedDate = transaction.createdAt;
    formattedTime = '';
  }

  const handleDownloadPdf = () => {
    downloadInvoicePdf({
      id: transaction.id,
      storeName: 'Shree Ganesh Kirana',
      storeTagline: 'Smart Kirana & Daily Grocery Provisions',
      createdAt: transaction.createdAt,
      language: transaction.language,
      transcript: transaction.transcript,
      totalPaise: transaction.totalPaise,
      itemCount: transaction.itemCount,
      lines: transaction.lines,
    });
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 print:p-0 print:bg-white print:static">
      {/* Modal Dialog Card */}
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[92vh] print:max-h-none print:shadow-none print:w-full print:rounded-none">
        {/* Top Control Bar (Hidden when printing) */}
        <div className="p-3.5 sm:p-4 bg-[#0B5D3B] text-white flex flex-wrap items-center justify-between gap-3 shadow print:hidden">
          <div className="flex items-center gap-2">
            <Receipt className="w-5 h-5 text-emerald-300" />
            <span className="font-bold text-sm sm:text-base">Bill & Receipt</span>
            <span className="text-xs bg-emerald-800/80 px-2 py-0.5 rounded text-emerald-200 font-mono">
              {transaction.id}
            </span>
          </div>

          {/* View Format Switcher */}
          <div className="flex items-center bg-black/20 p-1 rounded-lg border border-white/10 text-xs font-semibold">
            <button
              onClick={() => setFormat('a4')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded transition ${
                format === 'a4'
                  ? 'bg-emerald-500 text-white shadow'
                  : 'text-emerald-200 hover:text-white'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>A4 Invoice</span>
            </button>
            <button
              onClick={() => setFormat('thermal')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded transition ${
                format === 'thermal'
                  ? 'bg-emerald-500 text-white shadow'
                  : 'text-emerald-200 hover:text-white'
              }`}
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>80mm Thermal</span>
            </button>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleDownloadPdf}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition shadow-sm"
              title="Download official A4 PDF bill"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Download PDF</span>
            </button>
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-[#0B5D3B] hover:bg-emerald-50 text-xs font-bold transition shadow-sm"
              title="Print bill or thermal receipt"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
            <button
              onClick={onClose}
              className="p-1 rounded-lg hover:bg-white/10 text-white/80 hover:text-white transition"
              title="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Bill Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-gray-50 flex justify-center print:bg-white print:p-0 print:overflow-visible">
          {format === 'a4' ? (
            /* =================== A4 TAX INVOICE FORMAT =================== */
            <div
              id="printable-a4-bill"
              className="w-full max-w-xl bg-white border border-gray-200 shadow-sm rounded-xl p-6 print:border-none print:shadow-none print:p-2 print:max-w-none text-gray-900"
            >
              {/* Store Branding Header */}
              <div className="border-b-2 border-[#0B5D3B] pb-4 mb-4 flex justify-between items-start">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <div className="w-8 h-8 rounded-lg bg-[#0B5D3B] text-white flex items-center justify-center font-bold text-base shadow">
                      🎙️
                    </div>
                    <div>
                      <h1 className="text-xl font-extrabold text-[#0B5D3B] tracking-tight">
                        SHREE GANESH KIRANA
                      </h1>
                      <p className="text-[11px] text-gray-500 font-medium">
                        Smart Kirana & Daily Grocery Provisions
                      </p>
                    </div>
                  </div>
                  <div className="text-[11px] text-gray-500 flex flex-col gap-0.5 mt-2">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-emerald-600" />
                      Station Road, Main Bazar, Anand, Gujarat
                    </span>
                    <span className="flex items-center gap-1">
                      <Phone className="w-3 h-3 text-emerald-600" />
                      +91 98765 43210
                    </span>
                  </div>
                </div>

                <div className="text-right">
                  <span className="inline-block bg-[#0B5D3B] text-white text-[11px] font-bold px-2.5 py-1 rounded tracking-wider uppercase">
                    Tax Invoice / Bill
                  </span>
                  <div className="mt-2 text-xs text-gray-600">
                    <div className="font-bold text-gray-800 font-mono">{transaction.id}</div>
                    <div className="text-[11px] text-gray-500 mt-0.5">
                      {formattedDate} {formattedTime}
                    </div>
                  </div>
                </div>
              </div>

              {/* Order Metadata Box */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 bg-gray-50 p-3 rounded-lg border border-gray-100 mb-4 text-xs">
                <div>
                  <span className="text-gray-400 block text-[10px] uppercase font-bold">
                    Order Mode
                  </span>
                  <span className="font-semibold text-gray-800">
                    Voice Assistant ({transaction.language.toUpperCase()})
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 block text-[10px] uppercase font-bold">
                    Total Items
                  </span>
                  <span className="font-semibold text-gray-800">
                    {transaction.itemCount} items
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 block text-[10px] uppercase font-bold">
                    Payment Status
                  </span>
                  <span className="font-bold text-emerald-700 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    PAID / CASH
                  </span>
                </div>
              </div>

              {/* Itemized Table */}
              <table className="w-full text-left text-xs mb-4 border-collapse">
                <thead>
                  <tr className="bg-[#0B5D3B] text-white font-bold">
                    <th className="py-2 px-2.5 rounded-l text-center w-8">#</th>
                    <th className="py-2 px-2.5">Item Description</th>
                    <th className="py-2 px-2.5 text-center">Qty & Unit</th>
                    <th className="py-2 px-2.5 text-right">Rate</th>
                    <th className="py-2 px-2.5 rounded-r text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {transaction.lines.map((item, idx) => (
                    <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50/70'}>
                      <td className="py-2 px-2.5 text-center text-gray-400">{idx + 1}</td>
                      <td className="py-2 px-2.5 font-bold text-gray-800">{item.name}</td>
                      <td className="py-2 px-2.5 text-center text-gray-600 font-medium">
                        {item.qtyMilli / 1000} {item.unit}
                      </td>
                      <td className="py-2 px-2.5 text-right text-gray-600">
                        {formatRupees(item.unitPricePaise)}
                      </td>
                      <td className="py-2 px-2.5 text-right font-bold text-gray-900">
                        {formatRupees(item.lineTotalPaise)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Total & Summary Block */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-emerald-50/60 p-4 rounded-xl border border-emerald-100 mb-4">
                <div className="text-xs text-gray-600">
                  {transaction.transcript && (
                    <div>
                      <span className="font-semibold text-gray-700">Audio Transcript: </span>
                      <span className="italic text-gray-500">&quot;{transaction.transcript}&quot;</span>
                    </div>
                  )}
                  <div className="text-[11px] text-gray-400 mt-1">
                    All prices inclusive of applicable local taxes.
                  </div>
                </div>

                <div className="w-full sm:w-auto text-right">
                  <div className="text-xs text-gray-500 font-medium mb-0.5">Grand Total</div>
                  <div className="text-2xl font-extrabold text-[#0B5D3B] tracking-tight">
                    {formatRupees(transaction.totalPaise)}
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="pt-3 border-t border-gray-100 text-center text-[11px] text-gray-400">
                <p className="font-semibold text-gray-600">
                  Thank you for shopping at Shree Ganesh Kirana!
                </p>
                <p className="mt-0.5">
                  Verified with pure integer arithmetic. Powered by VaniKirana Voice Assistant.
                </p>
              </div>
            </div>
          ) : (
            /* =================== 80MM THERMAL RECEIPT FORMAT =================== */
            <div
              id="printable-thermal-bill"
              className="w-full max-w-[340px] bg-white border border-gray-300 shadow-md p-4 font-mono text-[12px] text-gray-900 leading-tight print:border-none print:shadow-none print:p-0 print:max-w-none print:w-[76mm]"
            >
              {/* Thermal Receipt Header */}
              <div className="text-center pb-2 border-b border-dashed border-gray-400 mb-2">
                <div className="font-bold text-sm text-gray-900 tracking-wider">
                  SHREE GANESH KIRANA
                </div>
                <div className="text-[10px] text-gray-600">Kirana & Daily Provisions</div>
                <div className="text-[10px] text-gray-500">Anand, Gujarat | Ph: 9876543210</div>
              </div>

              {/* Bill Meta */}
              <div className="text-[11px] space-y-0.5 pb-2 border-b border-dashed border-gray-400 mb-2">
                <div className="flex justify-between">
                  <span className="text-gray-500">Bill No:</span>
                  <span className="font-bold">{transaction.id}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Date:</span>
                  <span>{formattedDate} {formattedTime}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Order:</span>
                  <span>Voice ({transaction.language.toUpperCase()})</span>
                </div>
              </div>

              {/* Items Header */}
              <div className="flex justify-between font-bold text-[11px] pb-1 border-b border-dashed border-gray-400 mb-1.5">
                <span>ITEM (QTY)</span>
                <span>TOTAL</span>
              </div>

              {/* Lines */}
              <div className="space-y-1.5 pb-2 border-b border-dashed border-gray-400 mb-2 text-[11px]">
                {transaction.lines.map((l, idx) => (
                  <div key={idx}>
                    <div className="flex justify-between font-semibold">
                      <span className="truncate pr-2">{l.name}</span>
                      <span>{(l.lineTotalPaise / 100).toFixed(2)}</span>
                    </div>
                    <div className="text-[10px] text-gray-500 pl-1">
                      {l.qtyMilli / 1000} {l.unit} @ {(l.unitPricePaise / 100).toFixed(2)}
                    </div>
                  </div>
                ))}
              </div>

              {/* Totals */}
              <div className="space-y-1 pb-2 border-b-2 border-dashed border-gray-800 mb-2 text-[11px]">
                <div className="flex justify-between text-gray-600">
                  <span>Total Items:</span>
                  <span>{transaction.itemCount}</span>
                </div>
                <div className="flex justify-between text-base font-extrabold text-gray-900 pt-1">
                  <span>GRAND TOTAL:</span>
                  <span>{formatRupees(transaction.totalPaise)}</span>
                </div>
              </div>

              {/* Audio Transcript Note */}
              {transaction.transcript && (
                <div className="text-[10px] text-gray-500 italic pb-2 border-b border-dashed border-gray-300 mb-2">
                  Voice Note: &quot;{transaction.transcript}&quot;
                </div>
              )}

              {/* Thermal Footer */}
              <div className="text-center text-[10px] text-gray-600 space-y-0.5 pt-1">
                <p className="font-bold">Thank You! Visit Again!</p>
                <p className="text-gray-400">Powered by VaniKirana Assistant</p>
                <div className="font-mono text-[9px] text-gray-400 pt-1">
                  ********************************
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
