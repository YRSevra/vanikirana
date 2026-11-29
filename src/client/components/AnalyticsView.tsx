import React, { useState, useEffect } from 'react';
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  Package,
  Calendar,
  Download,
  Printer,
  ShoppingBag,
  Receipt,
  Award,
  AlertCircle,
  BarChart3,
  RefreshCw,
} from 'lucide-react';
import { MonthlyAnalytics } from '../../shared/types';
import { fetchMonthlyAnalytics, getExportCsvUrl } from '../lib/api';

export const AnalyticsView: React.FC = () => {
  const [analytics, setAnalytics] = useState<MonthlyAnalytics | null>(null);
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().substring(0, 7));
  const [isLoading, setIsLoading] = useState(false);

  const loadAnalytics = async () => {
    setIsLoading(true);
    try {
      const data = await fetchMonthlyAnalytics(selectedMonth);
      setAnalytics(data);
    } catch (err) {
      console.error('Failed to load analytics:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, [selectedMonth]);

  const handlePrint = () => {
    window.print();
  };

  const salesRevenueRupees = ((analytics?.salesRevenuePaise || 0) / 100).toFixed(2);
  const cogsRupees = ((analytics?.cogsPaise || 0) / 100).toFixed(2);
  const grossProfitRupees = ((analytics?.grossProfitPaise || 0) / 100).toFixed(2);
  const operatingExpensesRupees = ((analytics?.operatingExpensesPaise || 0) / 100).toFixed(2);
  const netProfitRupees = ((analytics?.netProfitPaise || 0) / 100).toFixed(2);
  const purchaseValueRupees = ((analytics?.purchaseValuePaise || 0) / 100).toFixed(2);
  const inventoryValueRupees = ((analytics?.inventoryValuePaise || 0) / 100).toFixed(2);

  const grossMarginPercent =
    analytics && analytics.salesRevenuePaise > 0
      ? ((analytics.grossProfitPaise / analytics.salesRevenuePaise) * 100).toFixed(1)
      : '0.0';

  const netMarginPercent =
    analytics && analytics.salesRevenuePaise > 0
      ? ((analytics.netProfitPaise / analytics.salesRevenuePaise) * 100).toFixed(1)
      : '0.0';

  const isNetProfitPositive = (analytics?.netProfitPaise || 0) >= 0;

  return (
    <div className="space-y-6">
      {/* Header Banner & Period Selector */}
      <div className="bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 text-white rounded-2xl p-5 shadow-sm border border-emerald-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-white/10 text-emerald-300">
              <BarChart3 className="w-5 h-5" />
            </span>
            <h2 className="text-xl font-bold tracking-tight">
              Monthly Business Analytics & P&L (दुकान का असली मुनाफा)
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-emerald-100/90 mt-1">
            Real kirana accounting: Gross Profit = Sales - COGS. Net Profit = Gross Profit - Operating Expenses.
          </p>
        </div>

        {/* Controls: Month selector, Print, Refresh */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-xl border border-white/10 text-xs sm:text-sm font-semibold">
            <span>Period:</span>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="bg-slate-800 text-white px-2 py-1 rounded-lg border border-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-400"
            />
          </div>

          <button
            onClick={loadAnalytics}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/10 transition"
            title="Refresh analytics"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          <button
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs sm:text-sm transition shadow-xs"
            title="Print Monthly Report"
          >
            <Printer className="w-4 h-4" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* Primary KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 1. Total Sales Revenue */}
        <div className="bg-white rounded-2xl p-5 border border-gray-200 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-gray-500 text-xs font-bold uppercase tracking-wider">
            <div>
              <span>Total Sales Revenue</span>
              <div className="text-[10px] text-emerald-700 font-semibold lowercase">कुल बिक्री / કુલ વેચાણ</div>
            </div>
            <span className="p-2 rounded-xl bg-emerald-50 text-emerald-700">
              <ShoppingBag className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-gray-900 mt-3">
            ₹{salesRevenueRupees}
          </div>
          <div className="text-[11px] text-gray-500 mt-2 font-medium">
            {analytics?.transactionCount || 0} completed customer bills
          </div>
        </div>

        {/* 2. Cost of Goods Sold (COGS) */}
        <div className="bg-white rounded-2xl p-5 border border-gray-200 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-gray-500 text-xs font-bold uppercase tracking-wider">
            <div>
              <span>Cost of Goods Sold (COGS)</span>
              <div className="text-[10px] text-amber-700 font-semibold lowercase">सामान की खरीद लागत</div>
            </div>
            <span className="p-2 rounded-xl bg-amber-50 text-amber-700">
              <Package className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-amber-900 mt-3">
            ₹{cogsRupees}
          </div>
          <div className="text-[11px] text-gray-500 mt-2 font-medium">
            Weighted purchase cost basis of sold goods
          </div>
        </div>

        {/* 3. Gross Profit */}
        <div className="bg-white rounded-2xl p-5 border border-gray-200 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-gray-500 text-xs font-bold uppercase tracking-wider">
            <div>
              <span>Gross Profit (सकल मुनाफा)</span>
              <div className="text-[10px] text-blue-700 font-semibold lowercase">बिक्री - खरीद लागत</div>
            </div>
            <span className="p-2 rounded-xl bg-blue-50 text-blue-700">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-blue-900 mt-3">
            ₹{grossProfitRupees}
          </div>
          <div className="text-[11px] text-blue-700 mt-2 font-bold">
            {grossMarginPercent}% Gross Margin
          </div>
        </div>

        {/* 4. Operating Expenses */}
        <div className="bg-white rounded-2xl p-5 border border-gray-200 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-gray-500 text-xs font-bold uppercase tracking-wider">
            <div>
              <span>Operating Expenses</span>
              <div className="text-[10px] text-purple-700 font-semibold lowercase">दुकान के खर्चे / દુકાન ખર્ચ</div>
            </div>
            <span className="p-2 rounded-xl bg-purple-50 text-purple-700">
              <Receipt className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-purple-900 mt-3">
            ₹{operatingExpensesRupees}
          </div>
          <div className="text-[11px] text-gray-500 mt-2 font-medium">
            Rent, salary, electricity, packaging
          </div>
        </div>
      </div>

      {/* Big Highlight: Net Profit Card */}
      <div
        className={`rounded-2xl p-6 border shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-6 ${
          isNetProfitPositive
            ? 'bg-gradient-to-r from-emerald-50 to-teal-50 border-emerald-300'
            : 'bg-gradient-to-r from-rose-50 to-orange-50 border-rose-300'
        }`}
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span
              className={`p-2 rounded-xl text-white font-bold ${
                isNetProfitPositive ? 'bg-emerald-600' : 'bg-rose-600'
              }`}
            >
              {isNetProfitPositive ? <TrendingUp className="w-5 h-5" /> : <TrendingDown className="w-5 h-5" />}
            </span>
            <h3 className="text-lg font-bold text-gray-900">
              Actual Net Profit (असली शुद्ध मुनाफा / ચોખ્ખો નફો)
            </h3>
          </div>
          <p className="text-xs sm:text-sm text-gray-600">
            Formula: Net Profit = Gross Profit (₹{grossProfitRupees}) - Operating Expenses (₹{operatingExpensesRupees})
          </p>
          <div className="text-xs font-semibold text-gray-500 mt-1">
            * Note: Bank balance is not profit. Net profit accounts for both purchase cost of goods and shop expenses.
          </div>
        </div>

        <div className="text-right">
          <div
            className={`text-3xl sm:text-4xl font-black tracking-tight ${
              isNetProfitPositive ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            ₹{netProfitRupees}
          </div>
          <div
            className={`text-xs font-extrabold uppercase tracking-wider mt-1 ${
              isNetProfitPositive ? 'text-emerald-600' : 'text-rose-600'
            }`}
          >
            {netMarginPercent}% Net Profit Margin
          </div>
        </div>
      </div>

      {/* Secondary Row: Inventory Asset Value & Purchases */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Inventory Asset Value */}
        <div className="bg-white rounded-2xl p-5 border border-gray-200 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-gray-500 text-xs font-bold uppercase tracking-wider">
            <div>
              <span>Current Inventory Value</span>
              <div className="text-[10px] text-teal-700 font-semibold lowercase">दुकान में रखे सामान का कुल मूल्य</div>
            </div>
            <Package className="w-4 h-4 text-teal-600" />
          </div>
          <div className="text-2xl font-black text-teal-900 mt-2">
            ₹{inventoryValueRupees}
          </div>
          <div className="text-[11px] text-gray-500 mt-1 font-medium">
            Total asset value of all products in stock
          </div>
        </div>

        {/* Total Purchases in Month */}
        <div className="bg-white rounded-2xl p-5 border border-gray-200 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-gray-500 text-xs font-bold uppercase tracking-wider">
            <div>
              <span>Purchases This Month</span>
              <div className="text-[10px] text-indigo-700 font-semibold lowercase">नए माल की कुल खरीद</div>
            </div>
            <Receipt className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-black text-indigo-900 mt-2">
            ₹{purchaseValueRupees}
          </div>
          <div className="text-[11px] text-gray-500 mt-1 font-medium">
            Goods restocked during {selectedMonth}
          </div>
        </div>

        {/* Stock Health Card */}
        <div className="bg-white rounded-2xl p-5 border border-gray-200 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-gray-500 text-xs font-bold uppercase tracking-wider">
            <div>
              <span>Inventory Stock Health</span>
              <div className="text-[10px] text-amber-700 font-semibold lowercase">स्टॉक की स्थिति</div>
            </div>
            <AlertCircle className="w-4 h-4 text-amber-600" />
          </div>
          <div className="flex items-center gap-3 mt-2">
            <div>
              <span className="text-xl font-bold text-amber-600">{analytics?.lowStockCount || 0}</span>
              <span className="text-xs text-gray-500 ml-1 font-semibold">Low Stock</span>
            </div>
            <span className="text-gray-300">|</span>
            <div>
              <span className="text-xl font-bold text-red-600">{analytics?.outOfStockCount || 0}</span>
              <span className="text-xs text-gray-500 ml-1 font-semibold">Out of Stock</span>
            </div>
          </div>
          <div className="text-[11px] text-gray-500 mt-1 font-medium">
            Automatic reorder suggestions available
          </div>
        </div>
      </div>

      {/* CSV Export & Reports Center */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-5">
        <div className="flex items-center gap-2 pb-4 mb-4 border-b border-gray-100">
          <Download className="w-5 h-5 text-emerald-600" />
          <h3 className="font-bold text-gray-900 text-base">Export Business Reports (रिपोर्ट डाउनलोड करें)</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <a
            href={getExportCsvUrl('profit-loss', selectedMonth)}
            download
            className="flex items-center justify-between p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/60 hover:bg-emerald-100/70 text-emerald-900 transition font-semibold text-xs sm:text-sm"
          >
            <span>P&L Summary CSV</span>
            <Download className="w-4 h-4 text-emerald-700" />
          </a>
          <a
            href={getExportCsvUrl('sales', selectedMonth)}
            download
            className="flex items-center justify-between p-3.5 rounded-xl border border-blue-200 bg-blue-50/60 hover:bg-blue-100/70 text-blue-900 transition font-semibold text-xs sm:text-sm"
          >
            <span>Sales Report CSV</span>
            <Download className="w-4 h-4 text-blue-700" />
          </a>
          <a
            href={getExportCsvUrl('inventory', selectedMonth)}
            download
            className="flex items-center justify-between p-3.5 rounded-xl border border-amber-200 bg-amber-50/60 hover:bg-amber-100/70 text-amber-900 transition font-semibold text-xs sm:text-sm"
          >
            <span>Inventory Stock CSV</span>
            <Download className="w-4 h-4 text-amber-700" />
          </a>
          <a
            href={getExportCsvUrl('expenses', selectedMonth)}
            download
            className="flex items-center justify-between p-3.5 rounded-xl border border-purple-200 bg-purple-50/60 hover:bg-purple-100/70 text-purple-900 transition font-semibold text-xs sm:text-sm"
          >
            <span>Expenses Report CSV</span>
            <Download className="w-4 h-4 text-purple-700" />
          </a>
        </div>
      </div>

      {/* Top-Selling Products Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-5">
        <div className="flex items-center gap-2 pb-4 mb-4 border-b border-gray-100">
          <Award className="w-5 h-5 text-amber-500" />
          <h3 className="font-bold text-gray-900 text-base">Top Selling Products in {selectedMonth}</h3>
        </div>

        {!analytics || analytics.topSellingProducts.length === 0 ? (
          <div className="text-center py-8 text-gray-400 text-sm">No sales recorded for {selectedMonth} yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-gray-50/80 text-gray-600 border-b border-gray-200 text-[11px] font-bold uppercase tracking-wider">
                  <th className="py-2.5 px-3">Product Name</th>
                  <th className="py-2.5 px-3 text-right">Quantity Sold</th>
                  <th className="py-2.5 px-3 text-right">Revenue (₹)</th>
                  <th className="py-2.5 px-3 text-right">Profit Contribution (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 font-medium">
                {analytics.topSellingProducts.map((p, idx) => (
                  <tr key={p.productId} className="hover:bg-gray-50/60 transition">
                    <td className="py-2.5 px-3 text-gray-900 font-semibold flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-gray-100 text-gray-600 text-[10px] font-bold flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <span>{p.name}</span>
                    </td>
                    <td className="py-2.5 px-3 text-right text-gray-700 font-semibold whitespace-nowrap">
                      {p.qtyMilli / 1000} {p.unit}
                    </td>
                    <td className="py-2.5 px-3 text-right text-gray-900 font-bold whitespace-nowrap">
                      ₹{(p.revenuePaise / 100).toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-emerald-700 font-bold whitespace-nowrap">
                      +₹{(p.profitPaise / 100).toFixed(2)}
                    </td>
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
