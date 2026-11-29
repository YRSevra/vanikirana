import React, { useState } from 'react';
import {
  X,
  Package,
  Search,
  Check,
  AlertCircle,
  Plus,
  Trash2,
  Edit2,
  Barcode as BarcodeIcon,
  AlertTriangle,
  Layers,
} from 'lucide-react';
import { Product, BaseUnit, Unit } from '../../shared/types';

interface InventoryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  onUpdatePrice: (id: string, newPricePaise: number) => Promise<void>;
  onUpdateProduct?: (id: string, updates: Partial<Product>) => Promise<void>;
  onCreateProduct?: (product: Partial<Product>) => Promise<void>;
  onDeleteProduct?: (id: string) => Promise<void>;
}

export const InventoryDrawer: React.FC<InventoryDrawerProps> = ({
  isOpen,
  onClose,
  products,
  onUpdatePrice,
  onUpdateProduct,
  onCreateProduct,
  onDeleteProduct,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // New product form state
  const [newName, setNewName] = useState('');
  const [newBarcode, setNewBarcode] = useState('');
  const [newUnit, setNewUnit] = useState<BaseUnit>('packet');
  const [newPriceRupees, setNewPriceRupees] = useState('');
  const [newStock, setNewStock] = useState('50');

  // Edit product form state
  const [editPriceRupees, setEditPriceRupees] = useState('');
  const [editStock, setEditStock] = useState('');
  const [editBarcode, setEditBarcode] = useState('');

  if (!isOpen) return null;

  const filtered = products.filter((p) => {
    const q = searchTerm.toLowerCase().trim();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      (p.barcode && p.barcode.includes(q)) ||
      p.aliases.some((a) => a.toLowerCase().includes(q))
    );
  });

  const handleStartEdit = (p: Product) => {
    setEditingProduct(p);
    setEditPriceRupees((p.pricePaise / 100).toString());
    setEditStock(((p.stockQtyMilli ?? 50000) / 1000).toString());
    setEditBarcode(p.barcode || '');
    setErrorMsg(null);
  };

  const handleSaveEdit = async () => {
    if (!editingProduct) return;
    const priceRupees = parseFloat(editPriceRupees);
    const stockVal = parseFloat(editStock);

    if (isNaN(priceRupees) || priceRupees < 0) {
      setErrorMsg('Please enter a valid price in Rupees');
      return;
    }
    if (isNaN(stockVal) || stockVal < 0) {
      setErrorMsg('Please enter a valid stock quantity');
      return;
    }

    setSavingId(editingProduct.id);
    setErrorMsg(null);
    try {
      if (onUpdateProduct) {
        await onUpdateProduct(editingProduct.id, {
          pricePaise: Math.round(priceRupees * 100),
          stockQtyMilli: Math.round(stockVal * 1000),
          barcode: editBarcode.trim() || undefined,
        });
      } else {
        await onUpdatePrice(editingProduct.id, Math.round(priceRupees * 100));
      }
      setEditingProduct(null);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to update product');
    } finally {
      setSavingId(null);
    }
  };

  const handleCreateNew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      setErrorMsg('Product name is required');
      return;
    }
    const price = parseFloat(newPriceRupees);
    if (isNaN(price) || price < 0) {
      setErrorMsg('Valid price is required');
      return;
    }

    const stock = parseFloat(newStock) || 50;

    setErrorMsg(null);
    try {
      if (onCreateProduct) {
        await onCreateProduct({
          name: newName.trim(),
          baseUnit: newUnit,
          pricePaise: Math.round(price * 100),
          barcode: newBarcode.trim() || undefined,
          stockQtyMilli: Math.round(stock * 1000),
          allowedUnits: newUnit === 'kg' ? ['kg', 'g'] : newUnit === 'l' ? ['l', 'ml'] : [newUnit],
        });
        setIsAddingNew(false);
        setNewName('');
        setNewBarcode('');
        setNewPriceRupees('');
        setNewStock('50');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to create product');
    }
  };

  const handleDelete = async (p: Product) => {
    if (!window.confirm(`Are you sure you want to delete ${p.name}?`)) return;
    try {
      if (onDeleteProduct) {
        await onDeleteProduct(p.id);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to delete product');
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 pl-4 sm:pl-10 max-w-full flex">
        <div className="w-screen max-w-xl bg-white shadow-2xl flex flex-col">
          {/* Header */}
          <div className="p-4 sm:p-5 bg-[#0B5D3B] text-white flex items-center justify-between shadow">
            <div className="flex items-center gap-2.5">
              <Package className="w-5 h-5 text-emerald-300" />
              <div>
                <h2 className="text-base font-bold tracking-tight">Inventory & Stock Catalog</h2>
                <p className="text-xs text-emerald-200">
                  {products.length} products • SQLite persistent stock
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setIsAddingNew(true);
                  setErrorMsg(null);
                }}
                className="flex items-center gap-1 px-2.5 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold rounded-lg transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Product</span>
              </button>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg hover:bg-white/10 text-white/80 hover:text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Search Box */}
          <div className="p-3 sm:p-4 bg-gray-50 border-b border-gray-200">
            <div className="relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
              <input
                type="text"
                placeholder="Search by product name, alias, or barcode..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
              />
            </div>
            {errorMsg && (
              <div className="mt-2 text-xs text-red-600 flex items-center gap-1 font-medium bg-red-50 p-2 rounded-lg border border-red-200">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>

          {/* Add New Product Form Modal/Accordion */}
          {isAddingNew && (
            <form onSubmit={handleCreateNew} className="p-4 bg-emerald-50/70 border-b border-emerald-200 space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold uppercase text-[#0B5D3B] tracking-wider">
                  Create New Product
                </span>
                <button
                  type="button"
                  onClick={() => setIsAddingNew(false)}
                  className="text-gray-400 hover:text-gray-600 text-xs font-bold"
                >
                  Cancel
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <label className="block text-gray-700 font-semibold mb-0.5">Product Name *</label>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. Kurkure Masala"
                    className="w-full px-2.5 py-1.5 border border-gray-300 rounded-lg bg-white"
                    required
                  />
                </div>
                <div>
                  <label className="block text-gray-700 font-semibold mb-0.5">Barcode (Optional)</label>
                  <input
                    type="text"
                    value={newBarcode}
                    onChange={(e) => setNewBarcode(e.target.value)}
                    placeholder="e.g. 8901234..."
                    className="w-full px-2.5 py-1.5 border border-gray-300 rounded-lg bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-gray-700 font-semibold mb-0.5">Base Unit</label>
                  <select
                    value={newUnit}
                    onChange={(e) => setNewUnit(e.target.value as BaseUnit)}
                    className="w-full px-2.5 py-1.5 border border-gray-300 rounded-lg bg-white"
                  >
                    <option value="packet">packet</option>
                    <option value="kg">kg</option>
                    <option value="pcs">pcs</option>
                    <option value="l">litre (l)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-gray-700 font-semibold mb-0.5">Price (₹) *</label>
                  <input
                    type="number"
                    step="0.5"
                    value={newPriceRupees}
                    onChange={(e) => setNewPriceRupees(e.target.value)}
                    placeholder="₹ 20"
                    className="w-full px-2.5 py-1.5 border border-gray-300 rounded-lg bg-white"
                    required
                  />
                </div>
              </div>

              <div className="flex justify-between items-center pt-1">
                <span className="text-[11px] text-gray-500">Initial Stock: 50 units</span>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[#0B5D3B] hover:bg-[#0F764C] text-white text-xs font-bold rounded-lg shadow-sm transition"
                >
                  Save Product
                </button>
              </div>
            </form>
          )}

          {/* Product List */}
          <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2.5 bg-[#FAF8F3]">
            {filtered.length === 0 ? (
              <div className="text-center py-12 text-sm text-gray-500">
                No matching products found.
              </div>
            ) : (
              filtered.map((p) => {
                const isEditing = editingProduct?.id === p.id;
                const stockQty = (p.stockQtyMilli ?? 50000) / 1000;
                const threshold = (p.lowStockThreshold ?? 10000) / 1000;
                const isLowStock = stockQty <= threshold;

                return (
                  <div
                    key={p.id}
                    className="bg-white rounded-xl p-3 sm:p-3.5 border border-gray-200/90 shadow-xs hover:shadow-sm transition"
                  >
                    {isEditing ? (
                      /* Inline Editing View */
                      <div className="space-y-2 text-xs">
                        <div className="font-bold text-gray-800 text-sm">{p.name}</div>
                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <label className="block text-[10px] text-gray-500 font-bold uppercase">
                              Price (₹/{p.baseUnit})
                            </label>
                            <input
                              type="number"
                              step="0.5"
                              value={editPriceRupees}
                              onChange={(e) => setEditPriceRupees(e.target.value)}
                              className="w-full px-2 py-1 border border-gray-300 rounded font-semibold text-gray-900"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-gray-500 font-bold uppercase">
                              Stock ({p.baseUnit})
                            </label>
                            <input
                              type="number"
                              step="1"
                              value={editStock}
                              onChange={(e) => setEditStock(e.target.value)}
                              className="w-full px-2 py-1 border border-gray-300 rounded font-semibold text-gray-900"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-gray-500 font-bold uppercase">
                              Barcode
                            </label>
                            <input
                              type="text"
                              value={editBarcode}
                              onChange={(e) => setEditBarcode(e.target.value)}
                              className="w-full px-2 py-1 border border-gray-300 rounded font-mono text-[11px]"
                            />
                          </div>
                        </div>

                        <div className="flex justify-end gap-1.5 pt-1">
                          <button
                            onClick={() => setEditingProduct(null)}
                            className="px-2.5 py-1 text-gray-600 hover:text-gray-900 text-xs font-semibold"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={handleSaveEdit}
                            disabled={savingId === p.id}
                            className="px-3 py-1 bg-[#0B5D3B] text-white rounded text-xs font-bold hover:bg-[#0F764C] transition flex items-center gap-1"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{savingId === p.id ? 'Saving...' : 'Save'}</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      /* Regular Display View */
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-gray-900 text-sm truncate">{p.name}</span>
                            {isLowStock && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 text-[10px] font-bold rounded bg-amber-100 text-amber-900 border border-amber-300">
                                <AlertTriangle className="w-3 h-3 text-amber-600" />
                                LOW STOCK
                              </span>
                            )}
                          </div>

                          <div className="text-xs text-gray-500 flex items-center gap-2 mt-0.5 flex-wrap">
                            <span className="font-semibold text-emerald-800">
                              ₹{(p.pricePaise / 100).toFixed(2)} / {p.baseUnit}
                            </span>
                            <span>•</span>
                            <span className={isLowStock ? 'font-bold text-amber-700' : 'text-gray-600'}>
                              Stock: {stockQty} {p.baseUnit}
                            </span>
                            {p.barcode && (
                              <>
                                <span>•</span>
                                <span className="font-mono text-[11px] text-gray-400 flex items-center gap-1">
                                  <BarcodeIcon className="w-3 h-3 text-gray-400" />
                                  {p.barcode}
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => handleStartEdit(p)}
                            className="p-1.5 text-gray-400 hover:text-[#0B5D3B] hover:bg-emerald-50 rounded-lg transition"
                            title="Edit product, price or stock"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(p)}
                            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                            title="Delete product from catalog"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
