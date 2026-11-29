import React, { useState, useEffect } from 'react';
import {
  Receipt,
  PlusCircle,
  History,
  Calendar,
  IndianRupee,
  Trash2,
  Tag,
  AlertCircle,
  CheckCircle2,
  Filter,
  DollarSign,
  PieChart,
} from 'lucide-react';
import { Expense, ExpenseCategory } from '../../shared/types';
import { fetchExpenses, createExpense, deleteExpense } from '../lib/api';

interface ExpensesViewProps {
  onExpenseChanged?: () => void;
}

const CATEGORY_LABELS: Record<ExpenseCategory, { label: string; hindi: string; color: string }> = {
  rent: { label: 'Shop Rent', hindi: 'दुकान किराया', color: 'bg-blue-100 text-blue-800 border-blue-200' },
  salary: { label: 'Employee Salaries', hindi: 'कर्मचारी वेतन', color: 'bg-purple-100 text-purple-800 border-purple-200' },
  electricity: { label: 'Electricity Bills', hindi: 'बिजली बिल', color: 'bg-amber-100 text-amber-800 border-amber-200' },
  transport: { label: 'Transport / Freight', hindi: 'माल भाड़ा / ट्रांसपोर्ट', color: 'bg-orange-100 text-orange-800 border-orange-200' },
  internet_mobile: { label: 'Internet & Mobile', hindi: 'इंटरनेट / फोन', color: 'bg-cyan-100 text-cyan-800 border-cyan-200' },
  packaging: { label: 'Packaging Materials', hindi: 'पैकिंग थैली / डिब्बे', color: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  maintenance: { label: 'Shop Maintenance', hindi: 'दुकान मरम्मत', color: 'bg-rose-100 text-rose-800 border-rose-200' },
  other: { label: 'Other Expenses', hindi: 'अन्य खर्चे', color: 'bg-gray-100 text-gray-800 border-gray-200' },
};

export const ExpensesView: React.FC<ExpensesViewProps> = ({ onExpenseChanged }) => {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form State
  const [category, setCategory] = useState<ExpenseCategory>('electricity');
  const [amountRupees, setAmountRupees] = useState('');
  const [description, setDescription] = useState('');
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().substring(0, 10));
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'upi' | 'bank_transfer' | 'other'>('cash');
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Month filter state
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().substring(0, 7));

  const loadExpenses = async () => {
    setIsLoading(true);
    try {
      const data = await fetchExpenses({ month: selectedMonth, limit: 100 });
      setExpenses(data);
    } catch (err: any) {
      console.error('Failed to load expenses:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadExpenses();
  }, [selectedMonth]);

  const handleRecordExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(amountRupees);
    if (isNaN(amount) || amount <= 0) {
      setStatusMessage({ type: 'error', text: 'Please enter a valid expense amount in Rupees' });
      return;
    }
    if (!description.trim()) {
      setStatusMessage({ type: 'error', text: 'Please enter a description for the expense' });
      return;
    }

    setIsSubmitting(true);
    setStatusMessage(null);

    try {
      const amountPaise = Math.round(amount * 100);
      await createExpense({
        amountPaise,
        category,
        expenseDate,
        description: description.trim(),
        paymentMethod,
      });

      setStatusMessage({
        type: 'success',
        text: `Recorded ₹${amount.toFixed(2)} for ${CATEGORY_LABELS[category].label}!`,
      });

      setAmountRupees('');
      setDescription('');
      loadExpenses();
      if (onExpenseChanged) onExpenseChanged();
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Failed to record expense' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteExpense = async (id: string) => {
    if (!confirm('Are you sure you want to delete this expense entry?')) return;
    try {
      await deleteExpense(id);
      setExpenses((prev) => prev.filter((e) => e.id !== id));
      if (onExpenseChanged) onExpenseChanged();
    } catch (err: any) {
      alert(err.message || 'Failed to delete expense');
    }
  };

  // Monthly summary calculations
  const totalMonthExpensePaise = expenses.reduce((sum, e) => sum + e.amountPaise, 0);

  // Category breakdown
  const categoryTotals: Record<string, number> = {};
  for (const e of expenses) {
    categoryTotals[e.category] = (categoryTotals[e.category] || 0) + e.amountPaise;
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 to-indigo-950 text-white rounded-2xl p-5 shadow-sm border border-slate-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-white/10 text-indigo-300">
              <Receipt className="w-5 h-5" />
            </span>
            <h2 className="text-xl font-bold tracking-tight">Expense Management (दुकान खर्चे)</h2>
          </div>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            Track day-to-day shop operating costs: rent, electricity, salaries, transport and packaging. Operating expenses are kept separate from product purchases for accurate net profit.
          </p>
        </div>

        {/* Month Selector */}
        <div className="flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-xl border border-white/10 text-xs sm:text-sm font-semibold">
          <span>Month:</span>
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="bg-slate-800 text-white px-2 py-1 rounded-lg border border-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-400"
          />
        </div>
      </div>

      {/* KPI Cards: Total Expenses & Category Breakdown */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-gray-200 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-gray-500 text-xs font-bold uppercase tracking-wider">
            <span>Total Month Expenses</span>
            <Receipt className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-black text-gray-900 mt-2">
            ₹{(totalMonthExpensePaise / 100).toFixed(2)}
          </div>
          <div className="text-[11px] text-gray-500 mt-1 font-medium">
            {expenses.length} expense entries recorded in {selectedMonth}
          </div>
        </div>

        {/* Top 3 Expense categories */}
        {Object.entries(categoryTotals)
          .sort(([, a], [, b]) => b - a)
          .slice(0, 3)
          .map(([cat, paise]) => {
            const meta = CATEGORY_LABELS[cat as ExpenseCategory] || CATEGORY_LABELS.other;
            return (
              <div key={cat} className="bg-white rounded-2xl p-5 border border-gray-200 shadow-sm flex flex-col justify-between">
                <div className="flex items-center justify-between text-gray-500 text-xs font-bold uppercase tracking-wider">
                  <span>{meta.label}</span>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${meta.color}`}>
                    {meta.hindi}
                  </span>
                </div>
                <div className="text-2xl font-black text-gray-900 mt-2">
                  ₹{(paise / 100).toFixed(2)}
                </div>
                <div className="text-[11px] text-gray-500 mt-1 font-medium">
                  {totalMonthExpensePaise > 0
                    ? `${((paise / totalMonthExpensePaise) * 100).toFixed(0)}% of monthly expenses`
                    : '0%'}
                </div>
              </div>
            );
          })}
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

      {/* Record Expense Form Card */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-5 sm:p-6">
        <div className="flex items-center gap-2 pb-4 mb-5 border-b border-gray-100">
          <PlusCircle className="w-5 h-5 text-indigo-600" />
          <h3 className="font-bold text-gray-900 text-base">Record New Expense (खर्चा दर्ज करें)</h3>
        </div>

        <form onSubmit={handleRecordExpense} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Category */}
          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
              Expense Category (खर्चे का प्रकार) *
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              className="w-full px-3 py-2.5 rounded-xl border border-gray-300 text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-none bg-gray-50"
              required
            >
              {(Object.keys(CATEGORY_LABELS) as ExpenseCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat].label} ({CATEGORY_LABELS[cat].hindi})
                </option>
              ))}
            </select>
          </div>

          {/* Amount in Rupees */}
          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
              Amount (राशि ₹) *
            </label>
            <div className="relative">
              <span className="absolute left-3 top-2.5 text-gray-400 font-bold text-sm">₹</span>
              <input
                type="number"
                step="any"
                min="0.01"
                value={amountRupees}
                onChange={(e) => setAmountRupees(e.target.value)}
                placeholder="0.00"
                className="w-full pl-7 pr-3 py-2.5 rounded-xl border border-gray-300 text-sm font-semibold focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                required
              />
            </div>
          </div>

          {/* Date */}
          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
              Date (दिनांक) *
            </label>
            <div className="relative">
              <Calendar className="w-4 h-4 absolute left-3 top-3 text-gray-400" />
              <input
                type="date"
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-gray-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                required
              />
            </div>
          </div>

          {/* Payment Method */}
          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
              Payment Method (भुगतान प्रकार)
            </label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as any)}
              className="w-full px-3 py-2.5 rounded-xl border border-gray-300 text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-none bg-gray-50"
            >
              <option value="cash">Cash (नकद)</option>
              <option value="upi">UPI / QR Code</option>
              <option value="bank_transfer">Bank Transfer / NEFT</option>
              <option value="other">Other</option>
            </select>
          </div>

          {/* Description */}
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
              Description (विवरण) *
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Shop monthly electricity bill paid via UPI"
              className="w-full px-3 py-2.5 rounded-xl border border-gray-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              required
            />
          </div>

          {/* Submit Button */}
          <div className="sm:col-span-2 lg:col-span-1 flex items-end">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white font-bold text-sm shadow-md transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Receipt className="w-4 h-4" />
              <span>{isSubmitting ? 'Recording...' : 'Record Expense'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Expense History List */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-5">
        <div className="flex items-center justify-between pb-4 mb-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-gray-600" />
            <h3 className="font-bold text-gray-900 text-base">Expense Log — {selectedMonth}</h3>
          </div>
          <span className="text-xs font-semibold text-gray-500">
            {expenses.length} Records
          </span>
        </div>

        {isLoading ? (
          <div className="text-center py-8 text-gray-400 text-sm">Loading expenses...</div>
        ) : expenses.length === 0 ? (
          <div className="text-center py-8 text-gray-400 text-sm">No expenses recorded for {selectedMonth}.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-gray-50/80 text-gray-600 border-b border-gray-200 text-[11px] font-bold uppercase tracking-wider">
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3">Description</th>
                  <th className="py-2.5 px-3">Payment</th>
                  <th className="py-2.5 px-3 text-right">Amount (₹)</th>
                  <th className="py-2.5 px-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 font-medium">
                {expenses.map((e) => {
                  const meta = CATEGORY_LABELS[e.category] || CATEGORY_LABELS.other;
                  return (
                    <tr key={e.id} className="hover:bg-gray-50/60 transition">
                      <td className="py-2.5 px-3 text-gray-500 whitespace-nowrap">{e.expenseDate}</td>
                      <td className="py-2.5 px-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${meta.color}`}>
                          {meta.label}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-gray-900 font-medium">{e.description}</td>
                      <td className="py-2.5 px-3 text-gray-600 uppercase text-[11px] font-bold">
                        {e.paymentMethod}
                      </td>
                      <td className="py-2.5 px-3 text-right text-gray-900 font-bold whitespace-nowrap">
                        ₹{(e.amountPaise / 100).toFixed(2)}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <button
                          onClick={() => handleDeleteExpense(e.id)}
                          className="p-1 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition"
                          title="Delete Expense"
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
    </div>
  );
};
