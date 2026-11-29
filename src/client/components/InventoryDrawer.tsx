import React, { useState } from 'react';
import { X, Package, Search, Check, AlertCircle } from 'lucide-react';
import { Product } from '../../shared/types';

interface InventoryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  onUpdatePrice: (id: string, newPricePaise: number) => Promise<void>;
}

export const InventoryDrawer: React.FC<InventoryDrawerProps> = ({
  isOpen,
  onClose,
  products,
  onUpdatePrice,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPriceRupees, setEditPriceRupees] = useState<string>('');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const filtered = products.filter((p) => {
    const q = searchTerm.toLowerCase().trim();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.aliases.some((a) => a.toLowerCase().includes(q))
    );
  });

  const handleStartEdit = (p: Product) => {
    setEditingId(p.id);
    setEditPriceRupees((p.pricePaise / 100).toString());
    setErrorMsg(null);
  };

  const handleSavePrice = async (p: Product) => {
    const rupees = parseFloat(editPriceRupees);
    if (isNaN(rupees) || rupees < 0) {
      setErrorMsg('Please enter a valid non-negative price');
      return;
    }
    const paise = Math.round(rupees * 100);
    setSavingId(p.id);
    setErrorMsg(null);
    try {
      await onUpdatePrice(p.id, paise);
      setEditingId(null);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to update price');
    } finally {
      setSavingId(null);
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
        <div className="w-screen max-w-lg bg-white shadow-2xl flex flex-col">
          {/* Header */}
          <div className="p-5 bg-[#0B5D3B] text-white flex items-center justify-between shadow">
            <div className="flex items-center gap-2.5">
              <Package className="w-5 h-5 text-emerald-300" />
              <div>
                <h2 className="text-base font-bold tracking-tight">Store Product Catalog & Prices</h2>
                <p className="text-xs text-emerald-200">Demo prices stored in SQLite database</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10 text-white/80 hover:text-white transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Search Box */}
          <div className="p-4 bg-gray-50 border-b border-gray-200">
            <div className="relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
              <input
                type="text"
                placeholder="Search products in English, हिन्दी or ગુજરાતી..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
              />
            </div>
            {errorMsg && (
              <div className="mt-2 text-xs text-red-600 flex items-center gap-1 font-medium">
                <AlertCircle className="w-3.5 h-3.5" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>

          {/* Product List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-[#FAF8F3]">
            {filtered.map((p) => {
              const isEditing = editingId === p.id;
              const isSaving = savingId === p.id;

              return (
                <div
                  key={p.id}
                  className="bg-white p-3.5 rounded-xl border border-gray-200 shadow-sm flex items-start justify-between gap-3"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-gray-900 text-sm">{p.name}</span>
                      <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-gray-100 text-gray-600">
                        per {p.baseUnit}
                      </span>
                      {p.densityKgPerL && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-medium border border-emerald-200">
                          {p.densityKgPerL} kg/L
                        </span>
                      )}
                    </div>
                    {/* Sample Aliases */}
                    <div className="text-[11px] text-gray-500 truncate mt-1">
                      Aliases: {p.aliases.slice(0, 5).join(', ')}
                    </div>
                  </div>

                  {/* Price & Edit Controls */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    {isEditing ? (
                      <div className="flex items-center gap-1">
                        <span className="text-xs text-gray-500">₹</span>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={editPriceRupees}
                          onChange={(e) => setEditPriceRupees(e.target.value)}
                          className="w-16 px-1.5 py-1 text-xs font-bold border border-emerald-500 rounded focus:outline-none"
                        />
                        <button
                          onClick={() => handleSavePrice(p)}
                          disabled={isSaving}
                          className="p-1 rounded bg-[#0B5D3B] text-white hover:bg-[#0F764C] text-xs font-bold"
                          title="Save price"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setEditingId(null)}
                          className="p-1 rounded bg-gray-200 text-gray-700 hover:bg-gray-300 text-xs font-bold"
                          title="Cancel"
                        >
                          ✕
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-sm text-[#0B5D3B]">
                          ₹{(p.pricePaise / 100).toFixed(2)}
                        </span>
                        <button
                          onClick={() => handleStartEdit(p)}
                          className="text-[11px] text-emerald-700 hover:text-emerald-900 font-semibold px-2 py-1 rounded bg-emerald-50 hover:bg-emerald-100 transition border border-emerald-200"
                        >
                          Edit
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
