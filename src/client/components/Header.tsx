import React from 'react';
import { Store, History, Package, Globe, Users, PlusCircle, Barcode } from 'lucide-react';
import { SupportedLanguage } from '../lib/speechRecognition';
import { CustomerSession } from '../../shared/session';

interface HeaderProps {
  language: SupportedLanguage;
  onLanguageChange: (lang: SupportedLanguage) => void;
  onOpenHistory: () => void;
  onOpenInventory: () => void;
  onOpenScanner: () => void;
  historyCount: number;
  sessions: CustomerSession[];
  activeSessionId: string;
  onSelectSession: (id: string) => void;
  onNewCustomer: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  language,
  onLanguageChange,
  onOpenHistory,
  onOpenInventory,
  onOpenScanner,
  historyCount,
  sessions,
  activeSessionId,
  onSelectSession,
  onNewCustomer,
}) => {
  return (
    <header className="bg-[#0B5D3B] text-white shadow-md sticky top-0 z-30">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        {/* Brand & Store Name */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-xl shadow-inner">
            🎙️
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-lg sm:text-xl tracking-tight text-white">
                VaniKirana
              </span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/30 text-emerald-300 border border-emerald-400/30 uppercase tracking-wider">
                Voice Billing
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-emerald-200/80 font-medium">
              <Store className="w-3.5 h-3.5 text-emerald-400" />
              <span>Shree Ganesh Kirana</span>
            </div>
          </div>
        </div>

        {/* Action Controls: Language & Drawers */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Language Selector */}
          <div className="flex items-center bg-black/20 rounded-lg p-0.5 border border-white/10">
            <Globe className="w-4 h-4 ml-2 text-emerald-300 hidden sm:inline" />
            <select
              value={language}
              onChange={(e) => onLanguageChange(e.target.value as SupportedLanguage)}
              className="bg-transparent text-xs sm:text-sm font-semibold px-2 py-1.5 text-white focus:outline-none cursor-pointer"
            >
              <option value="hi-IN" className="text-gray-900">🇮🇳 हिन्दी (Hindi)</option>
              <option value="gu-IN" className="text-gray-900">🇮🇳 ગુજરાતી (Gujarati)</option>
              <option value="en-IN" className="text-gray-900">🇬🇧 English (India)</option>
            </select>
          </div>

          {/* Barcode Scanner Button */}
          <button
            onClick={onOpenScanner}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-400/40 text-xs sm:text-sm font-semibold transition shadow-xs"
            title="Scan barcode with camera or keyboard scanner"
          >
            <Barcode className="w-4 h-4 text-emerald-200" />
            <span>Scan</span>
          </button>

          {/* Inventory Drawer Button */}
          <button
            onClick={onOpenInventory}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-800/60 hover:bg-emerald-700/80 text-emerald-100 border border-emerald-600/40 text-xs sm:text-sm font-medium transition"
            title="Manage Store Inventory & Prices"
          >
            <Package className="w-4 h-4 text-emerald-300" />
            <span className="hidden sm:inline">Prices</span>
          </button>

          {/* History Drawer Button */}
          <button
            onClick={onOpenHistory}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-800/60 hover:bg-emerald-700/80 text-emerald-100 border border-emerald-600/40 text-xs sm:text-sm font-medium transition relative"
            title="View Bill History"
          >
            <History className="w-4 h-4 text-emerald-300" />
            <span className="hidden sm:inline">History</span>
            {historyCount > 0 && (
              <span className="w-5 h-5 rounded-full bg-amber-500 text-black text-[11px] font-bold flex items-center justify-center shadow">
                {historyCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Multi-Customer Session Tabs Bar */}
      <div className="bg-[#08482D] border-t border-emerald-700/50 px-4 sm:px-6 py-1.5">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-2 overflow-x-auto">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-300/80 flex items-center gap-1 mr-1">
              <Users className="w-3.5 h-3.5" />
              <span>Customers:</span>
            </span>

            {sessions.map((sess) => {
              const isActive = sess.id === activeSessionId;
              const itemCount = sess.lines.length;
              return (
                <button
                  key={sess.id}
                  onClick={() => onSelectSession(sess.id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition shrink-0 ${
                    isActive
                      ? 'bg-emerald-500 text-white shadow-sm ring-1 ring-white/30'
                      : 'bg-emerald-900/60 hover:bg-emerald-800/80 text-emerald-200 border border-emerald-700/60'
                  }`}
                >
                  <span>Customer #{sess.customerNumber}</span>
                  <span
                    className={`text-[10px] px-1 rounded ${
                      sess.state === 'ACTIVE'
                        ? 'bg-emerald-700 text-emerald-100'
                        : sess.state === 'PAUSED'
                        ? 'bg-amber-600 text-white'
                        : sess.state === 'HELD'
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-700 text-gray-200'
                    }`}
                  >
                    {sess.state}
                  </span>
                  {itemCount > 0 && (
                    <span className="text-[10px] bg-black/30 px-1 rounded font-mono">
                      {itemCount} {itemCount === 1 ? 'item' : 'items'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            onClick={onNewCustomer}
            className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600/70 hover:bg-emerald-500 text-white text-xs font-bold transition shrink-0 ml-2"
            title="Add another customer bill session"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>+ New Customer</span>
          </button>
        </div>
      </div>
    </header>
  );
};
