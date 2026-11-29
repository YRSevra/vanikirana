import React from 'react';
import { Play, RotateCcw, MessageSquare, Lightbulb } from 'lucide-react';

interface TranscriptProps {
  transcript: string;
  onChange: (val: string) => void;
  onParse: () => void;
  onClear: () => void;
  isListening: boolean;
}

const SAMPLE_ORDERS = [
  {
    label: 'Phase E 5-Item Sentence',
    text: '2 kilo aata 2 kilo chini 1 packet Maggi 1 litre milk aur 2 kilo chawal',
    badge: '5 Products',
  },
  {
    label: 'Sequential Add: Aata & Chini',
    text: '2 kilo aata',
    badge: 'Add Item',
  },
  {
    label: 'Sequential Add: Chini',
    text: '2 kilo chini add karo',
    badge: 'Add Item',
  },
  {
    label: 'Sequential Add: Maggi',
    text: '1 packet Maggi',
    badge: 'Add Item',
  },
  {
    label: 'Sequential Add: Milk',
    text: '1 litre milk',
    badge: 'Add Item',
  },
  {
    label: 'Update: Aata 2 se 3 kilo',
    text: 'Aata 2 kilo nahi 3 kilo kar do',
    badge: 'Update',
  },
  {
    label: 'Update: Chini 1 kilo',
    text: 'Chini 2 kilo se 1 kilo kar do',
    badge: 'Update',
  },
  {
    label: 'Remove: Chini hata do',
    text: '2 kilo chini hata do',
    badge: 'Remove',
  },
  {
    label: 'Remove: Maggi cancel karo',
    text: 'Maggi remove karo',
    badge: 'Remove',
  },
  {
    label: 'Golden Multi-Item (₹184)',
    text: 'Do kilo Aata, ek packet Britannia biscuit aur 500 gram refined tel',
    badge: 'Golden',
  },
  {
    label: 'ખાંડ અને તેલ (Gujarati)',
    text: 'બે કિલો ખાંડ અને અડધો કિલો તેલ',
    badge: 'Gujarati',
  },
];

export const Transcript: React.FC<TranscriptProps> = ({
  transcript,
  onChange,
  onParse,
  onClear,
  isListening,
}) => {
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-200/80 p-5 sm:p-6">
      {/* Title & Actions */}
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-emerald-700" />
          <h2 className="text-sm font-bold uppercase tracking-wider text-gray-700">
            Order Transcript
          </h2>
          {isListening && (
            <span className="text-[11px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
              Live Transcribing...
            </span>
          )}
        </div>
        {transcript && (
          <button
            onClick={onClear}
            className="text-xs text-gray-500 hover:text-red-600 flex items-center gap-1 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        )}
      </div>

      {/* Editable Text Area */}
      <div className="relative">
        <textarea
          rows={3}
          value={transcript}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Type or speak an order (e.g. 'Do kilo aata, 1 packet maggi aur 500 gram cheeni')..."
          className="w-full text-sm sm:text-base font-medium p-3.5 rounded-xl border border-gray-200 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 outline-none resize-none transition bg-gray-50/50"
        />
      </div>

      {/* Parse Action Button */}
      <div className="mt-3 flex justify-end">
        <button
          onClick={onParse}
          disabled={!transcript.trim()}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B5D3B] hover:bg-[#0F764C] text-white font-semibold text-sm transition shadow-sm disabled:opacity-40 disabled:cursor-not-allowed active:scale-98"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>Parse Order & Bill</span>
        </button>
      </div>

      {/* Sample Order Chips */}
      <div className="mt-4 pt-3.5 border-t border-gray-100">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-600 mb-2">
          <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
          <span>Quick Demo Sample Orders (Click to Test):</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {SAMPLE_ORDERS.map((sample, idx) => (
            <button
              key={idx}
              onClick={() => {
                onChange(sample.text);
              }}
              className="text-xs px-2.5 py-1.5 rounded-lg bg-[#FAF8F3] hover:bg-emerald-50 text-gray-700 hover:text-emerald-900 border border-gray-200 hover:border-emerald-300 font-medium transition text-left flex items-center gap-1.5"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span>{sample.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
