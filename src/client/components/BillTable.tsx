import React from 'react';
import {
  Trash2,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Plus,
  RefreshCw,
  ShoppingBag,
  Barcode,
} from 'lucide-react';
import { ParsedLine, Product, Unit, LineStatus } from '../../shared/types';

interface BillTableProps {
  lines: ParsedLine[];
  products: Product[];
  onUpdateLine: (index: number, updated: Partial<ParsedLine>) => void;
  onDeleteLine: (index: number) => void;
  onAddManualLine: () => void;
  onOpenScanner?: () => void;
  customerNumber?: number;
  sessionState?: string;
  intentNotice?: { type: 'success' | 'warning'; message: string } | null;
}

const ALL_UNITS: Unit[] = ['kg', 'g', 'l', 'ml', 'pcs', 'packet', 'dozen'];

export const BillTable: React.FC<BillTableProps> = ({
  lines,
  products,
  onUpdateLine,
  onDeleteLine,
  onAddManualLine,
  onOpenScanner,
  customerNumber = 1,
  sessionState = 'ACTIVE',
  intentNotice,
}) => {
  const getProduct = (id: string | null): Product | undefined => {
    if (!id) return undefined;
    return products.find((p) => p.id === id);
  };

  const formatPaise = (paise: number): string => {
    return (paise / 100).toFixed(2);
  };

  const getStatusBadge = (line: ParsedLine, index: number) => {
    switch (line.status) {
      case 'matched':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            Matched
          </span>
        );
      case 'ambiguous':
        return (
          <div className="flex flex-col gap-1">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
              <AlertTriangle className="w-3 h-3 text-amber-600" />
              Ambiguous
            </span>
            {line.candidates && line.candidates.length > 0 && (
              <select
                aria-label="Select ambiguous product"
                value={line.productId || ''}
                onChange={(e) => {
                  const selectedId = e.target.value;
                  const prod = getProduct(selectedId);
                  if (prod) {
                    onUpdateLine(index, {
                      productId: prod.id,
                      status: 'matched',
                      unit: prod.baseUnit,
                      reason: undefined,
                    });
                  }
                }}
                className="text-xs bg-amber-50 border border-amber-300 rounded px-1.5 py-1 text-gray-800 focus:outline-none focus:ring-1 focus:ring-amber-500 font-medium"
              >
                <option value="">-- Choose Item --</option>
                {line.candidates.map((cid) => {
                  const cand = getProduct(cid);
                  return (
                    <option key={cid} value={cid}>
                      {cand?.name || cid} (₹{cand ? formatPaise(cand.pricePaise) : '0'}/{cand?.baseUnit})
                    </option>
                  );
                })}
              </select>
            )}
          </div>
        );
      case 'needs_review':
        return (
          <div className="flex flex-col gap-1">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-orange-100 text-orange-800 border border-orange-200">
              <RefreshCw className="w-3 h-3 text-orange-600" />
              Needs Review
            </span>
            {line.reason && (
              <span className="text-[11px] text-orange-700 leading-tight">
                {line.reason}
              </span>
            )}
            <button
              onClick={() => onUpdateLine(index, { status: 'matched', reason: undefined })}
              className="text-[11px] text-emerald-700 hover:text-emerald-900 font-bold underline text-left"
            >
              Approve Line ✓
            </button>
          </div>
        );
      case 'unknown':
        return (
          <div className="flex flex-col gap-1">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-800 border border-red-200">
              <HelpCircle className="w-3 h-3 text-red-600" />
              Unknown Product
            </span>
            <select
              aria-label="Select product for unknown item"
              value={line.productId || ''}
              onChange={(e) => {
                const selectedId = e.target.value;
                const prod = getProduct(selectedId);
                if (prod) {
                  onUpdateLine(index, {
                    productId: prod.id,
                    status: 'matched',
                    unit: prod.baseUnit,
                    reason: undefined,
                  });
                }
              }}
              className="text-xs bg-red-50 border border-red-300 rounded px-1.5 py-1 text-gray-800 focus:outline-none focus:ring-1 focus:ring-red-500 font-medium"
            >
              <option value="">-- Assign Product --</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (₹{formatPaise(p.pricePaise)}/{p.baseUnit})
                </option>
              ))}
            </select>
          </div>
        );
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-200/80 p-5 sm:p-6">
      {/* Session Active Customer Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <ShoppingBag className="w-4 h-4 text-emerald-700" />
          <h2 className="text-sm font-bold uppercase tracking-wider text-gray-700">
            Customer #{customerNumber} Bill ({lines.length} {lines.length === 1 ? 'item' : 'items'})
          </h2>
          <span
            className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
              sessionState === 'ACTIVE'
                ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                : sessionState === 'PAUSED'
                ? 'bg-amber-100 text-amber-800 border border-amber-200'
                : sessionState === 'HELD'
                ? 'bg-blue-100 text-blue-800 border border-blue-200'
                : 'bg-gray-100 text-gray-700'
            }`}
          >
            {sessionState}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {onOpenScanner && (
            <button
              onClick={onOpenScanner}
              className="flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:text-emerald-950 bg-emerald-100/80 hover:bg-emerald-200 px-3 py-1.5 rounded-lg border border-emerald-300 transition"
              title="Open Barcode Scanner"
            >
              <Barcode className="w-3.5 h-3.5" />
              <span>Scan Barcode</span>
            </button>
          )}
          <button
            onClick={onAddManualLine}
            className="flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-900 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 rounded-lg border border-emerald-200 transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Item Manually</span>
          </button>
        </div>
      </div>

      {/* Dynamic Voice Intent Feedback Notice (e.g. "Removed: 2 kilo chini", or "Item not found in bill") */}
      {intentNotice && (
        <div
          className={`mb-4 p-2.5 rounded-xl text-xs font-medium flex items-center gap-2 animate-fade-in ${
            intentNotice.type === 'warning'
              ? 'bg-amber-50 border border-amber-200 text-amber-900'
              : 'bg-emerald-50 border border-emerald-200 text-emerald-900'
          }`}
        >
          {intentNotice.type === 'warning' ? (
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          )}
          <span>{intentNotice.message}</span>
        </div>
      )}

      {lines.length === 0 ? (
        <div className="text-center py-12 px-4 border-2 border-dashed border-gray-200 rounded-xl bg-gray-50/50">
          <p className="text-gray-400 text-sm font-medium">
            No items in the bill yet. Speak into the microphone or type above to generate a bill.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto -mx-2 sm:mx-0">
          <table className="w-full min-w-[560px] text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-200 text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                <th className="py-2.5 px-3">Product</th>
                <th className="py-2.5 px-3 w-28">Quantity</th>
                <th className="py-2.5 px-3 w-28">Unit</th>
                <th className="py-2.5 px-3 text-right">Price</th>
                <th className="py-2.5 px-3 text-right">Line Total</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-2 text-center w-12">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-sm">
              {lines.map((line, idx) => {
                const prod = getProduct(line.productId);
                const humanQty = line.qtyMilli / 1000;
                const unitPricePaise = prod ? prod.pricePaise : 0;
                // Pure integer line calculation
                const lineTotalPaise =
                  prod && (line.status === 'matched' || line.status === 'needs_review')
                    ? Math.floor((line.qtyMilli * unitPricePaise + 500) / 1000)
                    : 0;

                const allowedUnits = prod ? prod.allowedUnits : ALL_UNITS;

                return (
                  <tr key={idx} className="hover:bg-gray-50/60 transition group">
                    {/* Product Name or Selector */}
                    <td className="py-3 px-3 font-semibold text-gray-800">
                      {prod ? (
                        <div>
                          <div>{prod.name}</div>
                          <div className="text-[11px] text-gray-400 font-normal truncate max-w-xs">
                            &quot;{line.rawText}&quot;
                          </div>
                        </div>
                      ) : (
                        <div>
                          <span className="text-red-700 italic">Unidentified Item</span>
                          <div className="text-[11px] text-gray-400 font-normal">
                            &quot;{line.rawText}&quot;
                          </div>
                        </div>
                      )}
                    </td>

                    {/* Quantity (Editable) */}
                    <td className="py-3 px-3">
                      <input
                        type="number"
                        step="any"
                        min="0.001"
                        value={humanQty}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value) || 0;
                          const newMilli = Math.round(val * 1000);
                          let newStatus: LineStatus = line.status;
                          let newReason = line.reason;

                          // Sanity check
                          if ((line.unit === 'kg' || line.unit === 'l') && newMilli > 25000) {
                            newStatus = 'needs_review';
                            newReason = 'Quantity > 25 kg/L requires shopkeeper verification';
                          } else if ((line.unit === 'pcs' || line.unit === 'packet') && newMilli > 100000) {
                            newStatus = 'needs_review';
                            newReason = 'Quantity > 100 items requires shopkeeper verification';
                          }

                          onUpdateLine(idx, {
                            qtyMilli: newMilli,
                            status: newStatus,
                            reason: newReason,
                          });
                        }}
                        className="w-24 px-2 py-1 border border-gray-200 rounded-lg text-sm font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500 bg-white"
                      />
                    </td>

                    {/* Unit (Dropdown) */}
                    <td className="py-3 px-3">
                      <select
                        aria-label="Unit"
                        value={line.unit}
                        onChange={(e) => {
                          const newUnit = e.target.value as Unit;
                          let newStatus = line.status;
                          let newReason = line.reason;
                          if (prod && !prod.allowedUnits.includes(newUnit)) {
                            newStatus = 'needs_review';
                            newReason = `Unit '${newUnit}' not allowed for ${prod.name}`;
                          }
                          onUpdateLine(idx, {
                            unit: newUnit,
                            status: newStatus,
                            reason: newReason,
                          });
                        }}
                        className="px-2 py-1 border border-gray-200 rounded-lg text-sm font-medium focus:outline-none focus:ring-1 focus:ring-emerald-500 bg-white cursor-pointer"
                      >
                        {allowedUnits.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                    </td>

                    {/* Unit Price */}
                    <td className="py-3 px-3 text-right font-medium text-gray-500">
                      {prod ? `₹${formatPaise(unitPricePaise)}/${prod.baseUnit}` : '—'}
                    </td>

                    {/* Line Total */}
                    <td className="py-3 px-3 text-right font-bold text-gray-900">
                      {lineTotalPaise > 0 ? `₹${formatPaise(lineTotalPaise)}` : '—'}
                    </td>

                    {/* Status Badge */}
                    <td className="py-3 px-3">
                      {getStatusBadge(line, idx)}
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-2 text-center">
                      <button
                        onClick={() => onDeleteLine(idx)}
                        className="p-1.5 text-gray-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition"
                        title="Delete line"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
