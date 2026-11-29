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
  Building2,
  TrendingUp,
  Tag,
  Filter,
} from 'lucide-react';
import { Product, BaseUnit, Unit } from '../../shared/types';

interface InventoryDrawerProps {
  isOpen?: boolean;
  onClose?: () => void;
  products: Product[];
  onUpdatePrice: (id: string, newPricePaise: number) => Promise<void>;
  onUpdateProduct?: (id: string, updates: Partial<Product>) => Promise<void>;
  onCreateProduct?: (product: Partial<Product>) => Promise<void>;
  onDeleteProduct?: (id: string) => Promise<void>;
  isModal?: boolean;
}

export const InventoryDrawer: React.FC<InventoryDrawerProps> = ({
  isOpen = true,
  onClose,
  products,
  onUpdatePrice,
  onUpdateProduct,
  onCreateProduct,
  onDeleteProduct,
  isModal = true,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // New product form state
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('Grocery & Staples');
  const [newBarcode, setNewBarcode] = useState('');
  const [newUnit, setNewUnit] = useState<BaseUnit>('packet');
  const [newPriceRupees, setNewPriceRupees] = useState('');
  const [newCostRupees, setNewCostRupees] = useState('');
  const [newStock, setNewStock] = useState('50');
  const [newLowThreshold, setNewLowThreshold] = useState('10');
  const [newSupplier, setNewSupplier] = useState('');

  // Edit product form state
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editPriceRupees, setEditPriceRupees] = useState('');
  const [editCostRupees, setEditCostRupees] = useState('');
  const [editStock, setEditStock] = useState('');
  const [editThreshold, setEditThreshold] = useState('');
  const [editBarcode, setEditBarcode] = useState('');
  const [editSupplier, setEditSupplier] = useState('');

  if (isModal && !isOpen) return null;

  // Extract all available categories
  const categories = Array.from(new Set(products.map((p) => p.category || 'Grocery & Staples'))).sort();

  const filtered = products.filter((p) => {
    const q = searchTerm.toLowerCase().trim();
    const matchesSearch =
      !q ||
      p.name.toLowerCase().includes(q) ||
      (p.barcode && p.barcode.includes(q)) ||
      (p.supplierName && p.supplierName.toLowerCase().includes(q)) ||
      p.aliases.some((a) => a.toLowerCase().includes(q));

    const matchesCategory = selectedCategory === 'all' || (p.category || 'Grocery & Staples') === selectedCategory;

    const stockMilli = p.stockQtyMilli ?? 0;
    const threshold = p.lowStockThreshold ?? 10000;
    let matchesStock = true;
    if (stockFilter === 'out') {
      matchesStock = stockMilli <= 0;
    } else if (stockFilter === 'low') {
      matchesStock = stockMilli > 0 && stockMilli <= threshold;
    }

    return matchesSearch && matchesCategory && matchesStock;
  });

  const handleStartEdit = (p: Product) => {
    setEditingProduct(p);
    setEditName(p.name);
    setEditCategory(p.category || 'Grocery & Staples');
    setEditPriceRupees((p.pricePaise / 100).toString());
    setEditCostRupees(((p.purchasePricePaise ?? Math.round(p.pricePaise * 0.8)) / 100).toString());
    setEditStock(((p.stockQtyMilli ?? 50000) / 1000).toString());
    setEditThreshold(((p.lowStockThreshold ?? 10000) / 1000).toString());
    setEditBarcode(p.barcode || '');
    setEditSupplier(p.supplierName || '');
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleSaveEdit = async () => {
    if (!editingProduct) return;
    const priceRupees = parseFloat(editPriceRupees);
    const costRupees = parseFloat(editCostRupees);
    const stockVal = parseFloat(editStock);
    const thresholdVal = parseFloat(editThreshold);

    if (isNaN(priceRupees) || priceRupees < 0) {
      setErrorMsg('Please enter a valid selling price in Rupees');
      return;
    }
    if (isNaN(costRupees) || costRupees < 0) {
      setErrorMsg('Please enter a valid purchase price / cost in Rupees');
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
          name: editName.trim() || editingProduct.name,
          category: editCategory.trim() || 'Grocery & Staples',
          pricePaise: Math.round(priceRupees * 100),
          purchasePricePaise: Math.round(costRupees * 100),
          stockQtyMilli: Math.round(stockVal * 1000),
          lowStockThreshold: isNaN(thresholdVal) ? 10000 : Math.round(thresholdVal * 1000),
          barcode: editBarcode.trim() || undefined,
          supplierName: editSupplier.trim() || undefined,
        });
      } else {
        await onUpdatePrice(editingProduct.id, Math.round(priceRupees * 100));
      }
      setSuccessMsg(`Updated ${editingProduct.name} successfully!`);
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
      setErrorMsg('Valid selling price is required');
      return;
    }
    const cost = parseFloat(newCostRupees) || Math.round(price * 0.8);
    const stock = parseFloat(newStock) || 50;
    const threshold = parseFloat(newLowThreshold) || 10;

    setSavingId('new');
    setErrorMsg(null);
    try {
      if (onCreateProduct) {
        await onCreateProduct({
          name: newName.trim(),
          category: newCategory.trim() || 'Grocery & Staples',
          baseUnit: newUnit,
          allowedUnits: newUnit === 'kg' ? ['kg', 'g'] : newUnit === 'l' ? ['l', 'ml'] : [newUnit],
          pricePaise: Math.round(price * 100),
          purchasePricePaise: Math.round(cost * 100),
          stockQtyMilli: Math.round(stock * 1000),
          lowStockThreshold: Math.round(threshold * 1000),
          barcode: newBarcode.trim() || undefined,
          supplierName: newSupplier.trim() || undefined,
          aliases: [newName.toLowerCase().trim()],
        });
      }
      setSuccessMsg(`Added ${newName} to catalog!`);
      setIsAddingNew(false);
      setNewName('');
      setNewBarcode('');
      setNewPriceRupees('');
      setNewCostRupees('');
      setNewSupplier('');
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to create product');
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete ${name}?`)) return;
    try {
      if (onDeleteProduct) {
        await onDeleteProduct(id);
        setSuccessMsg(`Deleted ${name}`);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to delete product');
    }
  };

  // Inventory Quick Stats
  const totalStockItems = products.length;
  const lowStockCount = products.filter(
    (p) => (p.stockQtyMilli ?? 0) > 0 && (p.stockQtyMilli ?? 0) <= (p.lowStockThreshold ?? 10000)
  ).length;
  const outOfStockCount = products.filter((p) => (p.stockQtyMilli ?? 0) <= 0).length;

  const content = (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-200">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-emerald-100 text-emerald-800">
              <Package className="w-5 h-5" />
            </span>
            <h2 className="text-xl font-bold text-gray-900 tracking-tight">
              Smart Inventory & Price Catalog (स्टॉक और कीमतें)
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            Manage kirana products, selling prices, cost basis, stock quantities, and barcodes.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setIsAddingNew(!isAddingNew);
              setEditingProduct(null);
              setErrorMsg(null);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 active:bg-emerald-800 text-white font-bold text-xs sm:text-sm shadow-xs transition"
          >
            <Plus className="w-4 h-4" />
            <span>{isAddingNew ? 'Close Form' : 'Add New Product'}</span>
          </button>
          {isModal && onClose && (
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Stats Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-gray-50 rounded-xl p-3 border border-gray-200">
          <div className="text-[11px] font-bold text-gray-500 uppercase">Total Products</div>
          <div className="text-xl font-extrabold text-gray-900 mt-1">{totalStockItems}</div>
        </div>
        <div
          onClick={() => setStockFilter('all')}
          className={`cursor-pointer rounded-xl p-3 border transition ${
            stockFilter === 'all' ? 'bg-emerald-50 border-emerald-300' : 'bg-gray-50 border-gray-200'
          }`}
        >
          <div className="text-[11px] font-bold text-gray-600 uppercase">All Stock</div>
          <div className="text-xl font-extrabold text-emerald-800 mt-1">{products.length}</div>
        </div>
        <div
          onClick={() => setStockFilter('low')}
          className={`cursor-pointer rounded-xl p-3 border transition ${
            stockFilter === 'low' ? 'bg-amber-50 border-amber-300 ring-2 ring-amber-400/40' : 'bg-gray-50 border-gray-200'
          }`}
        >
          <div className="text-[11px] font-bold text-amber-700 uppercase">Low Stock</div>
          <div className="text-xl font-extrabold text-amber-700 mt-1">{lowStockCount}</div>
        </div>
        <div
          onClick={() => setStockFilter('out')}
          className={`cursor-pointer rounded-xl p-3 border transition ${
            stockFilter === 'out' ? 'bg-red-50 border-red-300 ring-2 ring-red-400/40' : 'bg-gray-50 border-gray-200'
          }`}
        >
          <div className="text-[11px] font-bold text-red-700 uppercase">Out of Stock</div>
          <div className="text-xl font-extrabold text-red-700 mt-1">{outOfStockCount}</div>
        </div>
      </div>

      {/* Notification Alerts */}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 text-red-800 border border-red-200 text-xs sm:text-sm font-medium flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs sm:text-sm font-medium flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Add New Product Form */}
      {isAddingNew && (
        <form onSubmit={handleCreateNew} className="bg-emerald-50/60 rounded-2xl border border-emerald-200 p-5 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-emerald-200/60">
            <span className="font-bold text-sm text-emerald-950 flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-emerald-700" />
              Add New Product (नया सामान जोड़ें)
            </span>
            <button
              type="button"
              onClick={() => setIsAddingNew(false)}
              className="text-xs font-semibold text-gray-500 hover:text-gray-800"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Product Name *</label>
              <input
                type="text"
                placeholder="e.g. Basmati Rice"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs sm:text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Category</label>
              <input
                type="text"
                placeholder="e.g. Grocery & Staples"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs sm:text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Base Unit</label>
              <select
                value={newUnit}
                onChange={(e) => setNewUnit(e.target.value as BaseUnit)}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs sm:text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
              >
                <option value="packet">packet (पैकेट)</option>
                <option value="kg">kg (किलो)</option>
                <option value="l">litre (लीटर)</option>
                <option value="pcs">pcs (नग)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Selling Price (₹) *</label>
              <input
                type="number"
                step="any"
                min="0"
                placeholder="₹ selling price"
                value={newPriceRupees}
                onChange={(e) => setNewPriceRupees(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs sm:text-sm font-bold focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Purchase Cost (₹)</label>
              <input
                type="number"
                step="any"
                min="0"
                placeholder="₹ cost per unit"
                value={newCostRupees}
                onChange={(e) => setNewCostRupees(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs sm:text-sm font-bold focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Initial Stock ({newUnit})</label>
              <input
                type="number"
                step="any"
                min="0"
                placeholder="50"
                value={newStock}
                onChange={(e) => setNewStock(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs sm:text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Low Stock Alert ({newUnit})</label>
              <input
                type="number"
                step="any"
                min="0"
                placeholder="10"
                value={newLowThreshold}
                onChange={(e) => setNewLowThreshold(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs sm:text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Barcode / SKU</label>
              <input
                type="text"
                placeholder="Optional EAN/UPC"
                value={newBarcode}
                onChange={(e) => setNewBarcode(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs sm:text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Supplier Name</label>
              <input
                type="text"
                placeholder="e.g. Tata Consumer Products"
                value={newSupplier}
                onChange={(e) => setNewSupplier(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs sm:text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
              />
            </div>

            <div className="sm:col-span-2 flex items-end">
              <button
                type="submit"
                disabled={savingId === 'new'}
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-xs sm:text-sm shadow-xs transition"
              >
                {savingId === 'new' ? 'Saving...' : 'Save Product to Inventory'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Edit Product Modal Form */}
      {editingProduct && (
        <div className="bg-amber-50/70 rounded-2xl border border-amber-300 p-5 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-amber-200">
            <span className="font-bold text-sm text-amber-950 flex items-center gap-1.5">
              <Edit2 className="w-4 h-4 text-amber-700" />
              Edit: {editingProduct.name}
            </span>
            <button
              onClick={() => setEditingProduct(null)}
              className="text-xs font-semibold text-gray-500 hover:text-gray-800"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Product Name</label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs sm:text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none bg-white font-semibold"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Category</label>
              <input
                type="text"
                value={editCategory}
                onChange={(e) => setEditCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs sm:text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none bg-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Selling Price (₹)</label>
              <input
                type="number"
                step="any"
                min="0"
                value={editPriceRupees}
                onChange={(e) => setEditPriceRupees(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs sm:text-sm font-bold focus:ring-2 focus:ring-amber-500 focus:outline-none bg-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Purchase Cost (₹)</label>
              <input
                type="number"
                step="any"
                min="0"
                value={editCostRupees}
                onChange={(e) => setEditCostRupees(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs sm:text-sm font-bold focus:ring-2 focus:ring-amber-500 focus:outline-none bg-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">
                Current Stock ({editingProduct.baseUnit})
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={editStock}
                onChange={(e) => setEditStock(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs sm:text-sm font-semibold focus:ring-2 focus:ring-amber-500 focus:outline-none bg-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">
                Low Stock Threshold ({editingProduct.baseUnit})
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={editThreshold}
                onChange={(e) => setEditThreshold(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs sm:text-sm font-semibold focus:ring-2 focus:ring-amber-500 focus:outline-none bg-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Barcode / SKU</label>
              <input
                type="text"
                value={editBarcode}
                onChange={(e) => setEditBarcode(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs sm:text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none bg-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-gray-700 uppercase mb-1">Supplier</label>
              <input
                type="text"
                value={editSupplier}
                onChange={(e) => setEditSupplier(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs sm:text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none bg-white"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-4 flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="px-4 py-2 rounded-xl border border-gray-300 text-gray-700 font-semibold text-xs sm:text-sm hover:bg-gray-100 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                disabled={savingId === editingProduct.id}
                className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 active:bg-amber-700 text-white font-bold text-xs sm:text-sm shadow-xs transition"
              >
                {savingId === editingProduct.id ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        {/* Search Input */}
        <div className="relative w-full sm:flex-1">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-gray-400" />
          <input
            type="text"
            placeholder="Search by product name, barcode, alias or supplier..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-300 text-xs sm:text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
          />
        </div>

        {/* Category Filter */}
        <div className="w-full sm:w-auto">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="w-full sm:w-48 px-3 py-2 rounded-xl border border-gray-300 text-xs sm:text-sm font-semibold text-gray-700 focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
          >
            <option value="all">All Categories ({categories.length})</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Products Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-gray-50/90 text-gray-600 border-b border-gray-200 text-[11px] font-bold uppercase tracking-wider">
                <th className="py-3 px-3.5">Product & Category</th>
                <th className="py-3 px-3.5">Stock Quantity</th>
                <th className="py-3 px-3.5 text-right">Selling Price</th>
                <th className="py-3 px-3.5 text-right">Purchase Cost</th>
                <th className="py-3 px-3.5 text-right">Margin</th>
                <th className="py-3 px-3.5">Barcode / Supplier</th>
                <th className="py-3 px-3.5 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 font-medium">
              {filtered.map((p) => {
                const stockMilli = p.stockQtyMilli ?? 0;
                const thresholdMilli = p.lowStockThreshold ?? 10000;
                const stockQty = stockMilli / 1000;
                const isOutOfStock = stockMilli <= 0;
                const isLowStock = !isOutOfStock && stockMilli <= thresholdMilli;

                const sellingRupees = p.pricePaise / 100;
                const costRupees = (p.purchasePricePaise ?? Math.round(p.pricePaise * 0.8)) / 100;
                const marginPercent =
                  sellingRupees > 0 ? (((sellingRupees - costRupees) / sellingRupees) * 100).toFixed(0) : '0';

                return (
                  <tr key={p.id} className="hover:bg-gray-50/70 transition">
                    <td className="py-3 px-3.5">
                      <div className="font-bold text-gray-900">{p.name}</div>
                      <div className="text-[11px] text-gray-500 flex items-center gap-1.5 mt-0.5">
                        <span className="px-1.5 py-0.2 rounded bg-gray-100 font-semibold">{p.category || 'General'}</span>
                        <span>•</span>
                        <span>base: {p.baseUnit}</span>
                      </div>
                    </td>

                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          isOutOfStock
                            ? 'bg-red-100 text-red-800 border border-red-200'
                            : isLowStock
                            ? 'bg-amber-100 text-amber-800 border border-amber-200'
                            : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        }`}
                      >
                        {stockQty} {p.baseUnit}
                        {isOutOfStock && ' (Empty)'}
                        {isLowStock && ' (Low)'}
                      </span>
                      <div className="text-[10px] text-gray-400 mt-0.5 font-medium">
                        Min threshold: {thresholdMilli / 1000} {p.baseUnit}
                      </div>
                    </td>

                    <td className="py-3 px-3.5 text-right font-bold text-gray-900 whitespace-nowrap">
                      ₹{sellingRupees.toFixed(2)}
                    </td>

                    <td className="py-3 px-3.5 text-right font-medium text-gray-600 whitespace-nowrap">
                      ₹{costRupees.toFixed(2)}
                    </td>

                    <td className="py-3 px-3.5 text-right whitespace-nowrap">
                      <span className="text-emerald-700 font-bold text-xs bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-100">
                        {marginPercent}%
                      </span>
                    </td>

                    <td className="py-3 px-3.5 text-xs text-gray-600">
                      {p.barcode && (
                        <div className="flex items-center gap-1 font-mono text-[11px] text-gray-700">
                          <BarcodeIcon className="w-3 h-3 text-gray-400" />
                          <span>{p.barcode}</span>
                        </div>
                      )}
                      <div className="text-gray-400 text-[11px] truncate max-w-[140px]">
                        {p.supplierName || '—'}
                      </div>
                    </td>

                    <td className="py-3 px-3.5 text-center whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => handleStartEdit(p)}
                          className="p-1.5 rounded-lg text-amber-700 hover:bg-amber-50 transition"
                          title="Edit details, price, or stock"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(p.id, p.name)}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition"
                          title="Delete product"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  if (isModal) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
        <div className="relative w-full max-w-5xl bg-white rounded-3xl shadow-2xl p-6 sm:p-8 max-h-[90vh] overflow-y-auto border border-gray-100">
          {content}
        </div>
      </div>
    );
  }

  return content;
};
