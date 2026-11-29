import React from 'react';
import { Volume2, CheckCheck, AlertCircle, ShoppingCart } from 'lucide-react';
import { Bill } from '../../shared/types';

interface TotalBarProps {
  bill: Bill;
  onReadAloud: () => void;
  onConfirmSave: () => void;
  isSaving: boolean;
  isSpeaking: boolean;
  unresolvedCount: number;
}

export const TotalBar: React.FC<TotalBarProps> = ({
  bill,
  onReadAloud,
  onConfirmSave,
  isSaving,
  isSpeaking,
  unresolvedCount,
}) => {
  const formatRupees = (paise: number) => {
    const r = Math.floor(paise / 100);
    const p = paise % 100;
    return `₹${r}.${p.toString().padStart(2, '0')}`;
  };

  const isBlocked = bill.hasUnresolved || bill.lines.length === 0;

  return (
    <div className="bg-white rounded-2xl shadow-md border border-gray-200/90 p-5 sm:p-6 sticky bottom-4 z-20">
      {/* Unresolved Warning Banner */}
      {bill.hasUnresolved && (
        <div className="mb-4 p-3 bg-amber-50 border border-amber-300 text-amber-900 rounded-xl text-xs sm:text-sm flex items-center gap-2.5">
          <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
          <div className="flex-1 font-medium">
            <span className="font-bold">Trust Safety Lock:</span> {unresolvedCount} line item(s) require your resolution or approval before bill confirmation can be enabled.
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        {/* Total Display */}
        <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-start">
          <div className="w-12 h-12 rounded-xl bg-emerald-100/70 border border-emerald-300 flex items-center justify-center text-emerald-800">
            <ShoppingCart className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs uppercase font-bold tracking-wider text-gray-500">
              Total Amount
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-[#0B5D3B] tracking-tight">
              {formatRupees(bill.totalPaise)}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
          {/* Read Bill Aloud Button */}
          <button
            onClick={onReadAloud}
            disabled={bill.lines.length === 0}
            className={`flex items-center gap-2 px-4 py-3 rounded-xl border text-sm font-semibold transition ${
              isSpeaking
                ? 'bg-amber-100 border-amber-300 text-amber-900 animate-pulse'
                : 'bg-gray-100 hover:bg-gray-200 border-gray-300 text-gray-800 disabled:opacity-40 disabled:cursor-not-allowed'
            }`}
            title="Read bill items and total aloud to shopkeeper and customer"
          >
            <Volume2 className="w-4 h-4 text-emerald-700" />
            <span>{isSpeaking ? 'Reading Aloud...' : 'Read Aloud'}</span>
          </button>

          {/* Confirm & Save Button */}
          <button
            onClick={onConfirmSave}
            disabled={isBlocked || isSaving}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#0B5D3B] hover:bg-[#0F764C] text-white text-sm font-bold shadow-md hover:shadow-lg transition disabled:opacity-40 disabled:cursor-not-allowed active:scale-98"
            title={
              bill.hasUnresolved
                ? 'Resolve all ambiguous/unreviewed items to enable confirmation'
                : 'Save bill and record transaction'
            }
          >
            <CheckCheck className="w-4 h-4" />
            <span>{isSaving ? 'Saving...' : 'Confirm & Save Bill'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
