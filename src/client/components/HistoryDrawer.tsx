import React from 'react';
import { X, History, Clock, FileText, CheckCircle2 } from 'lucide-react';

interface StoredTx {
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
}

export const HistoryDrawer: React.FC<HistoryDrawerProps> = ({
  isOpen,
  onClose,
  transactions,
  isLoading,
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

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 pl-10 max-w-full flex">
        <div className="w-screen max-w-md bg-white shadow-2xl flex flex-col">
          {/* Header */}
          <div className="p-5 bg-[#0B5D3B] text-white flex items-center justify-between shadow">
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
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FAF8F3]">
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
                  className="bg-white rounded-xl p-4 border border-gray-200/90 shadow-sm hover:shadow transition"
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

                  {/* Timestamp & Meta */}
                  <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-400">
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
