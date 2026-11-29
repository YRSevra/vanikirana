import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  ShoppingCart,
  Building2,
  CheckCircle2,
  ArrowRight,
  RefreshCw,
  Search,
  Package,
} from 'lucide-react';
import { ReorderItem } from '../../shared/types';
import { fetchReorderList } from '../lib/api';

interface ReorderListViewProps {
  onQuickOrder: (productId: string, suggestedQtyMilli: number) => void;
}

export const ReorderListView: React.FC<ReorderListViewProps> = ({ onQuickOrder }) => {
  const [items, setItems] = useState<ReorderItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [customQuantities, setCustomQuantities] = useState<Record<string, number>>({});
  const [searchTerm, setSearchTerm] = useState('');

  const loadReorderList = async () => {
    setIsLoading(true);
    try {
      const data = await fetchReorderList();
      setItems(data);
      // Initialize custom quantities map
      const initial: Record<string, number> = {};
      for (const item of data) {
        initial[item.productId] = item.suggestedQtyMilli / 1000;
      }
      setCustomQuantities(initial);
    } catch (err: any) {
      console.error('Failed to load reorder list:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadReorderList();
  }, []);

  const handleQuantityChange = (productId: string, val: string) => {
    const num = parseFloat(val);
    setCustomQuantities((prev) => ({
      ...prev,
      [productId]: isNaN(num) || num < 0 ? 0 : num,
    }));
  };

  const filteredItems = items.filter((item) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      item.productName.toLowerCase().includes(q) ||
      (item.category && item.category.toLowerCase().includes(q)) ||
      (item.supplierName && item.supplierName.toLowerCase().includes(q))
    );
  });

  // Calculate estimated total order budget
  const totalEstimatedCostPaise = filteredItems.reduce((sum, item) => {
    const qty = customQuantities[item.productId] ?? (item.suggestedQtyMilli / 1000);
    const itemCost = Math.round(qty * item.purchasePricePaise);
    return sum + itemCost;
  }, 0);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-amber-700 to-orange-800 text-white rounded-2xl p-5 shadow-sm border border-amber-600/50 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-white/10 text-amber-200">
              <AlertTriangle className="w-5 h-5" />
            </span>
            <h2 className="text-xl font-bold tracking-tight">Smart Reorder List (री-ऑर्डर / मंगाने योग्य सामान)</h2>
          </div>
          <p className="text-xs sm:text-sm text-amber-100/90 mt-1">
            Products that reached or fell below minimum stock threshold. Suggested quantities are calculated automatically and can be adjusted before creating purchase entries.
          </p>
        </div>

        <button
          onClick={loadReorderList}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs sm:text-sm font-semibold transition"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Refresh</span>
        </button>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-gray-200 shadow-sm flex flex-col justify-between">
          <span className="text-gray-500 text-xs font-bold uppercase tracking-wider">
            Items Needing Reorder
          </span>
          <div className="text-3xl font-black text-amber-600 mt-2">
            {items.length}
          </div>
          <span className="text-[11px] text-gray-500 mt-1 font-medium">
            Products at or below safe minimum threshold
          </span>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-gray-200 shadow-sm flex flex-col justify-between">
          <span className="text-gray-500 text-xs font-bold uppercase tracking-wider">
            Estimated Replenishment Cost
          </span>
          <div className="text-3xl font-black text-gray-900 mt-2">
            ₹{(totalEstimatedCostPaise / 100).toFixed(2)}
          </div>
          <span className="text-[11px] text-gray-500 mt-1 font-medium">
            Based on current purchase prices & suggested quantities
          </span>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-gray-200 shadow-sm flex flex-col justify-between">
          <span className="text-gray-500 text-xs font-bold uppercase tracking-wider">
            Critical Out-of-Stock
          </span>
          <div className="text-3xl font-black text-red-600 mt-2">
            {items.filter((i) => i.currentStockQtyMilli <= 0).length}
          </div>
          <span className="text-[11px] text-gray-500 mt-1 font-medium">
            Products completely empty (0 stock)
          </span>
        </div>
      </div>

      {/* Reorder Table Card */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 text-amber-600" />
            <h3 className="font-bold text-gray-900 text-base">Replenishment Suggestions</h3>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-gray-400" />
            <input
              type="text"
              placeholder="Search reorder items..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-gray-200 text-xs sm:text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="text-center py-8 text-gray-400 text-sm">Checking stock levels...</div>
        ) : filteredItems.length === 0 ? (
          <div className="text-center py-12">
            <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
            <h4 className="font-bold text-gray-900 text-base">All Products Well Stocked!</h4>
            <p className="text-xs sm:text-sm text-gray-500 mt-1">
              No products are currently below their minimum threshold.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-gray-50/80 text-gray-600 border-b border-gray-200 text-[11px] font-bold uppercase tracking-wider">
                  <th className="py-2.5 px-3">Product Name</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3">Current Stock</th>
                  <th className="py-2.5 px-3">Min Threshold</th>
                  <th className="py-2.5 px-3">Suggested Order Qty</th>
                  <th className="py-2.5 px-3">Estimated Cost</th>
                  <th className="py-2.5 px-3">Supplier</th>
                  <th className="py-2.5 px-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 font-medium">
                {filteredItems.map((item) => {
                  const currentQty = item.currentStockQtyMilli / 1000;
                  const thresholdQty = item.lowStockThreshold / 1000;
                  const isOutOfStock = currentQty <= 0;
                  const userQty = customQuantities[item.productId] ?? (item.suggestedQtyMilli / 1000);
                  const itemEstCostPaise = Math.round(userQty * item.purchasePricePaise);

                  return (
                    <tr key={item.productId} className="hover:bg-gray-50/60 transition">
                      <td className="py-2.5 px-3 text-gray-900 font-semibold">
                        <div>{item.productName}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="text-[11px] px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 font-semibold">
                          {item.category}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold ${
                            isOutOfStock
                              ? 'bg-red-100 text-red-800 border border-red-200'
                              : 'bg-amber-100 text-amber-800 border border-amber-200'
                          }`}
                        >
                          {currentQty} {item.unit} {isOutOfStock ? '(OUT OF STOCK)' : '(LOW)'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-gray-500 whitespace-nowrap">
                        {thresholdQty} {item.unit}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            step="any"
                            min="0"
                            value={userQty}
                            onChange={(e) => handleQuantityChange(item.productId, e.target.value)}
                            className="w-20 px-2 py-1 rounded-lg border border-gray-300 text-xs font-bold text-gray-900 focus:ring-2 focus:ring-amber-500 focus:outline-none"
                          />
                          <span className="text-gray-400 text-xs font-semibold uppercase">{item.unit}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-gray-900 font-bold whitespace-nowrap">
                        ₹{(itemEstCostPaise / 100).toFixed(2)}
                      </td>
                      <td className="py-2.5 px-3 text-gray-600 text-xs">
                        {item.supplierName || '—'}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <button
                          onClick={() => onQuickOrder(item.productId, Math.round(userQty * 1000))}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 active:bg-emerald-800 text-white font-bold text-xs shadow-xs transition"
                          title="Record new purchase for this item"
                        >
                          <span>Order Stock</span>
                          <ArrowRight className="w-3.5 h-3.5" />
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
    </div>
  );
};
