import React from 'react';
import {
  Mic,
  MicOff,
  AlertCircle,
  Info,
  Sparkles,
  Pause,
  Play,
  UserPlus,
  Bookmark,
  XCircle,
} from 'lucide-react';
import { SupportedLanguage } from '../lib/speechRecognition';
import { SessionState } from '../../shared/session';

interface MicPanelProps {
  isListening: boolean;
  onToggleListening: () => void;
  language: SupportedLanguage;
  errorMessage: string | null;
  onClearError: () => void;
  sessionState: SessionState;
  customerNumber: number;
  onPauseListening: () => void;
  onResumeListening: () => void;
  onHoldOrder: () => void;
  onStartNewCustomer: () => void;
  onCancelOrder: () => void;
}

export const MicPanel: React.FC<MicPanelProps> = ({
  isListening,
  onToggleListening,
  language,
  errorMessage,
  onClearError,
  sessionState,
  customerNumber,
  onPauseListening,
  onResumeListening,
  onHoldOrder,
  onStartNewCustomer,
  onCancelOrder,
}) => {
  const isPaused = sessionState === 'PAUSED';

  const getPrompt = () => {
    if (isPaused) {
      return `Customer #${customerNumber} - Listening PAUSED. Ambient talk ignored.`;
    }
    if (isListening) {
      if (language === 'hi-IN') return `Customer #${customerNumber}: सुन रहे हैं... "2 किलो आटा", "चीनी हटा दो", "आटा 3 किलो कर दो"`;
      if (language === 'gu-IN') return `Customer #${customerNumber}: સાંભળી રહ્યા છીએ... ઓર્ડર બોલો (દા.ત: બે કિલો ખાંડ)`;
      return `Customer #${customerNumber}: Listening... Speak items to add, remove ("hata do"), or update ("kar do")`;
    }
    if (language === 'hi-IN') return `Customer #${customerNumber}: माइक दबाएं और आर्डर बोलें (सत्र सक्रिय रहेगा)`;
    if (language === 'gu-IN') return `Customer #${customerNumber}: માઇક દબાવો અને ઓર્ડર બોલો`;
    return `Customer #${customerNumber}: Tap microphone to speak (Order persists until completed)`;
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-200/80 p-5 sm:p-6 text-center relative overflow-hidden">
      {/* Background glow when listening */}
      {isListening && !isPaused && (
        <div className="absolute inset-0 bg-gradient-to-b from-emerald-500/5 to-transparent pointer-events-none" />
      )}
      {isPaused && (
        <div className="absolute inset-0 bg-gradient-to-b from-amber-500/5 to-transparent pointer-events-none" />
      )}

      {/* Customer Session Status & Top Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <span className="font-bold text-sm text-gray-800">Customer #{customerNumber}</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider ${
              sessionState === 'ACTIVE'
                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                : sessionState === 'PAUSED'
                ? 'bg-amber-100 text-amber-800 border border-amber-300'
                : sessionState === 'HELD'
                ? 'bg-blue-100 text-blue-800 border border-blue-300'
                : 'bg-gray-100 text-gray-700 border border-gray-300'
            }`}
          >
            {sessionState}
          </span>
          {isPaused && (
            <span className="text-xs text-amber-700 font-medium hidden sm:inline">
              (Speech ignored to prevent ambient noise)
            </span>
          )}
        </div>

        {/* Action Controls for Quick Customer Switching */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={onStartNewCustomer}
            className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200 transition"
            title="Start a new customer session"
          >
            <UserPlus className="w-3.5 h-3.5 text-emerald-700" />
            <span>New Customer</span>
          </button>
          <button
            onClick={onHoldOrder}
            className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg bg-blue-50 text-blue-800 hover:bg-blue-100 border border-blue-200 transition"
            title="Hold this order and serve someone else"
          >
            <Bookmark className="w-3.5 h-3.5 text-blue-700" />
            <span>Hold Order</span>
          </button>
          <button
            onClick={onCancelOrder}
            className="flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-lg bg-red-50 text-red-700 hover:bg-red-100 border border-red-200 transition"
            title="Cancel this customer's active order"
          >
            <XCircle className="w-3.5 h-3.5 text-red-600" />
            <span className="hidden sm:inline">Cancel</span>
          </button>
        </div>
      </div>

      {/* Mic & Pause Button Controls */}
      <div className="flex flex-col items-center justify-center">
        <div className="flex items-center gap-4 mb-3">
          {/* Main Voice Toggle */}
          <button
            onClick={onToggleListening}
            className={`w-20 h-20 sm:w-24 sm:h-24 rounded-full flex items-center justify-center transition-all duration-300 shadow-lg ${
              isListening && !isPaused
                ? 'bg-red-500 text-white animate-voice-pulse hover:bg-red-600'
                : isPaused
                ? 'bg-amber-500 text-white hover:bg-amber-600'
                : 'bg-[#0B5D3B] text-white hover:bg-[#0F764C] hover:scale-105 active:scale-95'
            }`}
            aria-label={isListening ? 'Stop listening' : 'Start voice order'}
          >
            {isListening && !isPaused ? (
              <MicOff className="w-8 h-8 sm:w-10 sm:h-10 text-white animate-pulse" />
            ) : (
              <Mic className="w-8 h-8 sm:w-10 sm:h-10 text-white" />
            )}
          </button>

          {/* Explicit Pause / Resume Listening Button */}
          {isListening && (
            <div className="flex flex-col items-start gap-1">
              {isPaused ? (
                <button
                  onClick={onResumeListening}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow transition active:scale-95"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Resume Listening</span>
                </button>
              ) : (
                <button
                  onClick={onPauseListening}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow transition active:scale-95"
                >
                  <Pause className="w-4 h-4 fill-current" />
                  <span>Pause Listening</span>
                </button>
              )}
              <span className="text-[10px] text-gray-500">
                {isPaused ? 'Click to unpause' : 'Pause for side-talk'}
              </span>
            </div>
          )}
        </div>

        {/* Status Text & Sound Wave */}
        {isListening && !isPaused ? (
          <div className="flex flex-col items-center gap-2">
            <div className="flex items-center gap-1.5 h-6">
              <span className="w-1.5 bg-emerald-600 rounded-full wave-bar-1" />
              <span className="w-1.5 bg-emerald-600 rounded-full wave-bar-2" />
              <span className="w-1.5 bg-emerald-600 rounded-full wave-bar-3" />
              <span className="w-1.5 bg-emerald-600 rounded-full wave-bar-4" />
              <span className="w-1.5 bg-emerald-600 rounded-full wave-bar-5" />
            </div>
            <p className="text-sm font-semibold text-emerald-700 animate-pulse flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-emerald-500" />
              {getPrompt()}
            </p>
          </div>
        ) : (
          <div>
            <p className="text-sm sm:text-base font-semibold text-gray-800">
              {getPrompt()}
            </p>
            <p className="text-xs text-gray-500 mt-1">
              Continuous order session: speak items sequentially. Silence pauses recognition without clearing your bill.
            </p>
          </div>
        )}
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="mt-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs sm:text-sm flex items-start justify-between gap-2 text-left">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 mt-0.5 text-red-500 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            onClick={onClearError}
            className="text-red-500 hover:text-red-800 font-bold px-1"
          >
            ✕
          </button>
        </div>
      )}

      {/* Persistent Session Notice */}
      <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-center gap-1.5 text-[11px] text-gray-500">
        <Info className="w-3.5 h-3.5 text-gray-400 shrink-0" />
        <span>
          Real-World Kirana Mode: Sequential commands accumulate in Customer #{customerNumber}&apos;s bill. Say &quot;hata do&quot; to remove or &quot;3 kilo kar do&quot; to update.
        </span>
      </div>
    </div>
  );
};
