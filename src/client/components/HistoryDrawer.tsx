import React from 'react';
import { X, History, Clock, FileText, CheckCircle2, Download, Printer, Eye } from 'lucide-react';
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

interface HistoryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  transactions: StoredTx[];
  isLoading: boolean;
  onViewBill: (tx: StoredTx, format?: 'a4' | 'thermal') => void;
}

export const HistoryDrawer: React.FC<HistoryDrawerProps> = ({
  isOpen,
  onClose,
  transactions,
  isLoading,
  onViewBill,
}) => {
  if (!isOpen) return null;

  const formatRupees = (paise: number) => {
    return `₹${(paise / 100).toFixed(2)}`;
  };

  const formatDate = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', ' + d.toLocaleDateString();
    } catch {
      return iso;
    }
  };

  const handleDownload = (e: React.MouseEvent, tx: StoredTx) => {
    e.stopPropagation();
    downloadInvoicePdf({
      id: tx.id,
      storeName: 'Shree Ganesh Kirana',
      storeTagline: 'Smart Kirana & Daily Grocery Provisions',
      createdAt: tx.createdAt,
      language: tx.language,
      transcript: tx.transcript,
      totalPaise: tx.totalPaise,
      itemCount: tx.itemCount,
      lines: tx.lines,
    });
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 pl-4 sm:pl-10 max-w-full flex">
        <div className="w-screen max-w-md bg-white shadow-2xl flex flex-col">
          {/* Header */}
          <div className="p-4 sm:p-5 bg-[#0B5D3B] text-white flex items-center justify-between shadow">
            <div className="flex items-center gap-2.5">
              <History className="w-5 h-5 text-emerald-300" />
              <h2 className="text-base font-bold tracking-tight">Recent Transactions</h2>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10 text-white/80 hover:text-white transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* List */}
          <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3 bg-[#FAF8F3]">
            {isLoading ? (
              <div className="text-center py-12 text-sm text-gray-500">
                Loading saved transactions...
              </div>
            ) : transactions.length === 0 ? (
              <div className="text-center py-16 px-4">
                <FileText className="w-10 h-10 text-gray-300 mx-auto mb-2" />
                <p className="text-sm font-semibold text-gray-600">No transactions saved yet</p>
                <p className="text-xs text-gray-400 mt-1">Confirmed bills will appear here.</p>
              </div>
            ) : (
              transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="bg-white rounded-xl p-3.5 sm:p-4 border border-gray-200/90 shadow-sm hover:shadow transition"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-[#0B5D3B] flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      {tx.id}
                    </span>
                    <span className="text-sm font-extrabold text-[#0B5D3B]">
                      {formatRupees(tx.totalPaise)}
                    </span>
                  </div>

                  {/* Transcript quote */}
                  <div className="text-xs text-gray-600 italic bg-gray-50 p-2 rounded-lg border border-gray-100 mb-2.5">
                    &quot;{tx.transcript}&quot;
                  </div>

                  {/* Lines preview */}
                  <div className="space-y-1 mb-2.5">
                    {tx.lines.map((l, idx) => (
                      <div key={idx} className="flex justify-between text-xs text-gray-700">
                        <span>
                          {l.name} ({l.qtyMilli / 1000} {l.unit})
                        </span>
                        <span className="font-semibold">{formatRupees(l.lineTotalPaise)}</span>
                      </div>
                    ))}
                  </div>

                  {/* Actions Bar: View Bill, PDF, Print */}
                  <div className="flex items-center justify-between gap-1.5 pt-2.5 border-t border-gray-100 mb-2">
                    <button
                      onClick={() => onViewBill(tx, 'a4')}
                      className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-[#0B5D3B] text-xs font-semibold border border-emerald-200/80 transition"
                      title="View Bill Details"
                    >
                      <Eye className="w-3.5 h-3.5 text-emerald-700" />
                      <span>View</span>
                    </button>
                    <button
                      onClick={(e) => handleDownload(e, tx)}
                      className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition shadow-xs"
                      title="Download PDF Invoice"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>PDF</span>
                    </button>
                    <button
                      onClick={() => onViewBill(tx, 'thermal')}
                      className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-semibold border border-gray-200 transition"
                      title="Print 80mm Thermal Receipt"
                    >
                      <Printer className="w-3.5 h-3.5 text-gray-600" />
                      <span>Print</span>
                    </button>
                  </div>

                  {/* Timestamp & Meta */}
                  <div className="pt-1.5 border-t border-gray-50 flex items-center justify-between text-[11px] text-gray-400">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatDate(tx.createdAt)}
                    </span>
                    <span className="uppercase font-semibold bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded">
                      {tx.language}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
