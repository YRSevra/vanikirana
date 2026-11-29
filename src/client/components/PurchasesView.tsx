import React, { useState, useEffect } from 'react';
import {
  PackagePlus,
  Truck,
  History,
  Calendar,
  IndianRupee,
  Building2,
  FileText,
  AlertCircle,
  CheckCircle2,
  Search,
  Filter,
} from 'lucide-react';
import { Product, Purchase } from '../../shared/types';
import { fetchPurchases, createPurchase } from '../lib/api';

interface PurchasesViewProps {
  products: Product[];
  onStockUpdated: () => void;
  initialProductId?: string;
  initialQtyMilli?: number;
}

export const PurchasesView: React.FC<PurchasesViewProps> = ({
  products,
  onStockUpdated,
  initialProductId,
  initialQtyMilli,
}) => {
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState<string>(initialProductId || (products[0]?.id ?? ''));
  const [qtyInput, setQtyInput] = useState<string>(initialQtyMilli ? String(initialQtyMilli / 1000) : '10');
  const [priceInput, setPriceInput] = useState<string>('');
  const [supplierInput, setSupplierInput] = useState<string>('');
  const [dateInput, setDateInput] = useState<string>(new Date().toISOString().substring(0, 10));
  const [notesInput, setNotesInput] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  // Selected product details
  const selectedProduct = products.find((p) => p.id === selectedProductId) || products[0];

  useEffect(() => {
    if (initialProductId) {
      setSelectedProductId(initialProductId);
    }
    if (initialQtyMilli) {
      setQtyInput(String(initialQtyMilli / 1000));
    }
  }, [initialProductId, initialQtyMilli]);

  // When selected product changes, pre-fill purchase price & supplier
  useEffect(() => {
    if (selectedProduct) {
      const defaultCostRupees = ((selectedProduct.purchasePricePaise ?? Math.round(selectedProduct.pricePaise * 0.8)) / 100).toFixed(2);
      setPriceInput(defaultCostRupees);
      setSupplierInput(selectedProduct.supplierName || '');
    }
  }, [selectedProductId, selectedProduct]);

  const loadPurchases = async () => {
    setIsLoading(true);
    try {
      const data = await fetchPurchases({ limit: 50 });
      setPurchases(data);
    } catch (err: any) {
      console.error('Failed to load purchases:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadPurchases();
  }, []);

  const handleRecordPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) return;

    const qty = parseFloat(qtyInput);
    if (isNaN(qty) || qty <= 0) {
      setStatusMessage({ type: 'error', text: 'Please enter a valid positive quantity' });
      return;
    }

    const priceRupees = parseFloat(priceInput);
    if (isNaN(priceRupees) || priceRupees < 0) {
      setStatusMessage({ type: 'error', text: 'Please enter a valid purchase price per unit' });
      return;
    }

    setIsSubmitting(true);
    setStatusMessage(null);

    try {
      const qtyMilli = Math.round(qty * 1000);
      const purchasePricePaise = Math.round(priceRupees * 100);

      const saved = await createPurchase({
        productId: selectedProduct.id,
        qtyMilli,
        unit: selectedProduct.baseUnit,
        purchasePricePaise,
        supplierName: supplierInput.trim() || undefined,
        purchaseDate: dateInput,
        notes: notesInput.trim() || undefined,
      });

      setStatusMessage({
        type: 'success',
        text: `Successfully added ${qty} ${selectedProduct.baseUnit} of ${selectedProduct.name} to inventory! Stock updated.`,
      });

      // Clear non-reusable inputs
      setNotesInput('');
      onStockUpdated();
      loadPurchases();
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Failed to record purchase' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const calculatedTotalCost = () => {
    const qty = parseFloat(qtyInput) || 0;
    const price = parseFloat(priceInput) || 0;
    return (qty * price).toFixed(2);
  };

  const filteredPurchases = purchases.filter((p) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      p.productName.toLowerCase().includes(q) ||
      (p.supplierName && p.supplierName.toLowerCase().includes(q)) ||
      p.purchaseDate.includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-emerald-800 to-teal-800 text-white rounded-2xl p-5 shadow-sm border border-emerald-700/50 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-white/10 text-emerald-200">
              <Truck className="w-5 h-5" />
            </span>
            <h2 className="text-xl font-bold tracking-tight">New Stock / Purchase Entry (माल आवक)</h2>
          </div>
          <p className="text-xs sm:text-sm text-emerald-100/90 mt-1">
            Record newly received goods from suppliers. Inventory stock and cost basis automatically increase upon saving.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-semibold bg-white/10 px-3 py-1.5 rounded-lg border border-white/10">
          <span>Total Entries:</span>
          <span className="bg-emerald-400 text-emerald-950 px-2 py-0.5 rounded-md font-bold">
            {purchases.length}
          </span>
        </div>
      </div>

      {/* Notification Alert */}
      {statusMessage && (
        <div
          className={`p-4 rounded-xl flex items-center gap-3 border text-sm font-medium transition-all ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-red-50 text-red-800 border-red-200'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* Purchase Entry Form Card */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-5 sm:p-6">
        <div className="flex items-center gap-2 pb-4 mb-5 border-b border-gray-100">
          <PackagePlus className="w-5 h-5 text-emerald-600" />
          <h3 className="font-bold text-gray-900 text-base">Record Received Stock (नया स्टॉक जोड़ें)</h3>
        </div>

        <form onSubmit={handleRecordPurchase} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Select Product */}
          <div className="sm:col-span-2 lg:col-span-1">
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
              Select Product (सामान चुनें) *
            </label>
            <select
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-gray-300 text-sm font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-gray-50"
              required
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.category || 'General'}) — Current: {((p.stockQtyMilli ?? 0) / 1000)} {p.baseUnit}
                </option>
              ))}
            </select>
          </div>

          {/* Quantity Received */}
          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
              Quantity Received ({selectedProduct?.baseUnit || 'units'}) *
            </label>
            <div className="relative">
              <input
                type="number"
                step="any"
                min="0.001"
                value={qtyInput}
                onChange={(e) => setQtyInput(e.target.value)}
                placeholder="e.g. 50"
                className="w-full px-3 py-2.5 rounded-xl border border-gray-300 text-sm font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                required
              />
              <span className="absolute right-3 top-2.5 text-xs font-bold text-gray-400 uppercase">
                {selectedProduct?.baseUnit}
              </span>
            </div>
          </div>

          {/* Purchase Price per unit */}
          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
              Purchase Price / Unit (₹) *
            </label>
            <div className="relative">
              <span className="absolute left-3 top-2.5 text-gray-400 font-bold text-sm">₹</span>
              <input
                type="number"
                step="any"
                min="0"
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                placeholder="0.00"
                className="w-full pl-7 pr-3 py-2.5 rounded-xl border border-gray-300 text-sm font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                required
              />
            </div>
            <p className="text-[11px] text-gray-500 mt-1">
              Selling: ₹{((selectedProduct?.pricePaise ?? 0) / 100).toFixed(2)}
            </p>
          </div>

          {/* Supplier Name */}
          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
              Supplier / Distributor (सप्लायर)
            </label>
            <div className="relative">
              <Building2 className="w-4 h-4 absolute left-3 top-3 text-gray-400" />
              <input
                type="text"
                value={supplierInput}
                onChange={(e) => setSupplierInput(e.target.value)}
                placeholder="e.g. Mahalaxmi Wholesale"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-gray-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Purchase Date */}
          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
              Purchase Date (दिनांक) *
            </label>
            <div className="relative">
              <Calendar className="w-4 h-4 absolute left-3 top-3 text-gray-400" />
              <input
                type="date"
                value={dateInput}
                onChange={(e) => setDateInput(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-gray-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                required
              />
            </div>
          </div>

          {/* Total Cost Calculation Banner */}
          <div className="bg-emerald-50/80 rounded-xl p-3 border border-emerald-200 flex flex-col justify-center">
            <span className="text-xs text-emerald-800 font-medium">Total Purchase Cost:</span>
            <div className="text-xl font-black text-emerald-900 mt-0.5">
              ₹{calculatedTotalCost()}
            </div>
          </div>

          {/* Notes / Invoice Ref */}
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
              Notes / Invoice Ref # (बिल नंबर / टिप्पणी)
            </label>
            <input
              type="text"
              value={notesInput}
              onChange={(e) => setNotesInput(e.target.value)}
              placeholder="e.g. Bill #8492, payment on delivery"
              className="w-full px-3 py-2 rounded-xl border border-gray-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>

          {/* Submit Button */}
          <div className="sm:col-span-2 lg:col-span-1 flex items-end">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-600 active:bg-emerald-800 text-white font-bold text-sm shadow-md transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <PackagePlus className="w-4 h-4" />
              <span>{isSubmitting ? 'Saving Stock...' : 'Save & Increase Stock'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Purchase History Table Card */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-gray-600" />
            <h3 className="font-bold text-gray-900 text-base">Purchase History (पिछले स्टॉक की आवक)</h3>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-gray-400" />
            <input
              type="text"
              placeholder="Search by product or supplier..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-gray-200 text-xs sm:text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="text-center py-8 text-gray-400 text-sm">Loading purchase history...</div>
        ) : filteredPurchases.length === 0 ? (
          <div className="text-center py-8 text-gray-400 text-sm">No purchases recorded yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-gray-50/80 text-gray-600 border-b border-gray-200 text-[11px] font-bold uppercase tracking-wider">
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Product</th>
                  <th className="py-2.5 px-3">Quantity</th>
                  <th className="py-2.5 px-3">Cost / Unit</th>
                  <th className="py-2.5 px-3">Total Cost</th>
                  <th className="py-2.5 px-3">Supplier</th>
                  <th className="py-2.5 px-3">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 font-medium">
                {filteredPurchases.map((p) => (
                  <tr key={p.id} className="hover:bg-gray-50/60 transition">
                    <td className="py-2.5 px-3 text-gray-500 whitespace-nowrap">{p.purchaseDate}</td>
                    <td className="py-2.5 px-3 text-gray-900 font-semibold">{p.productName}</td>
                    <td className="py-2.5 px-3 text-emerald-800 font-bold whitespace-nowrap">
                      +{p.qtyMilli / 1000} {p.unit}
                    </td>
                    <td className="py-2.5 px-3 text-gray-700 whitespace-nowrap">
                      ₹{(p.purchasePricePaise / 100).toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 text-emerald-900 font-bold whitespace-nowrap">
                      ₹{(p.totalCostPaise / 100).toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 text-gray-600">{p.supplierName || '—'}</td>
                    <td className="py-2.5 px-3 text-gray-400 text-xs italic">{p.notes || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
