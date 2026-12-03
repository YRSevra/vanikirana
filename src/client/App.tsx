import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Header, ActiveTab } from './components/Header';
import { MicPanel } from './components/MicPanel';
import { Transcript } from './components/Transcript';
import { BillTable } from './components/BillTable';
import { TotalBar } from './components/TotalBar';
import { HistoryDrawer, StoredTx } from './components/HistoryDrawer';
import { InventoryDrawer } from './components/InventoryDrawer';
import { PurchasesView } from './components/PurchasesView';
import { ExpensesView } from './components/ExpensesView';
import { ReorderListView } from './components/ReorderListView';
import { AnalyticsView } from './components/AnalyticsView';
import { BillModal } from './components/BillModal';
import { BarcodeScannerModal } from './components/BarcodeScannerModal';
import { AccessCodeModal } from './components/AccessCodeModal';
import { VoiceRecognitionController, SupportedLanguage } from './lib/speechRecognition';
import { initHardwareBarcodeListener } from './lib/barcodeScanner';
import { formatBillAnnouncement, speakText, stopSpeaking } from './lib/speechSynthesis';
import {
  fetchProducts,
  updateProductPrice,
  createTransaction,
  fetchTransactions,
  createProduct,
  updateProduct as apiUpdateProduct,
  deleteProduct as apiDeleteProduct,
  fetchProductByBarcode,
  fetchReorderList,
  fetchAuthStatus,
  setStoreAccessCode,
  AuthStatus,
} from './lib/api';
import { SEED_PRODUCTS } from '../shared/products';
import { parseOrder } from '../shared/parser';
import { computeBill } from '../shared/billing';
import { Product, ParsedLine } from '../shared/types';
import {
  CustomerSession,
  createCustomerSession,
  pauseSession,
  resumeSession,
  holdSession,
  completeSession,
  cancelSession,
  applyVoiceIntent,
} from '../shared/session';
import { parseVoiceIntent } from '../shared/intent';
import { CheckCircle2 } from 'lucide-react';

export const App: React.FC = () => {
  // App State
  const [products, setProducts] = useState<Product[]>(SEED_PRODUCTS);
  const [language, setLanguage] = useState<SupportedLanguage>('hi-IN');
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');

  // Active View Tab Navigation
  const [activeTab, setActiveTab] = useState<ActiveTab>('billing');
  const [reorderCount, setReorderCount] = useState<number>(0);
  const [prefilledPurchase, setPrefilledPurchase] = useState<{ productId?: string; qtyMilli?: number }>({});

  // Multi-Customer Billing Sessions
  const [sessions, setSessions] = useState<CustomerSession[]>([createCustomerSession(1)]);
  const [activeSessionId, setActiveSessionId] = useState<string>(() => sessions[0].id);
  const [intentNotice, setIntentNotice] = useState<{ type: 'success' | 'warning'; message: string } | null>(null);

  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isInventoryOpen, setIsInventoryOpen] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [viewingTx, setViewingTx] = useState<StoredTx | null>(null);
  const [viewingFormat, setViewingFormat] = useState<'a4' | 'thermal'>('a4');
  const [justSavedTx, setJustSavedTx] = useState<StoredTx | null>(null);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [isAccessModalOpen, setIsAccessModalOpen] = useState(false);
  const [accessModalReason, setAccessModalReason] = useState<string | null>(null);

  // Speech Recognition Controller Reference
  const voiceCtrlRef = useRef<VoiceRecognitionController | null>(null);
  const pendingSaveAfterUnlockRef = useRef(false);

  // Active Session Lookup
  const activeSession = useMemo(() => {
    return sessions.find((s) => s.id === activeSessionId) || sessions[0];
  }, [sessions, activeSessionId]);

  // Load products & transactions on startup
  useEffect(() => {
    fetchProducts()
      .then((data) => {
        if (data && data.length > 0) setProducts(data);
      })
      .catch((err) => {
        console.warn('Backend unavailable, using client seed inventory:', err);
      });

    loadHistory();

    fetchAuthStatus()
      .then((status) => setAuthStatus(status))
      .catch(() => {});

    const handleUnauthorized = (e: Event) => {
      const detail = (e as CustomEvent<{ message?: string }>).detail;
      setAuthStatus((prev) => ({
        requiresAccessCode: true,
        authorized: false,
        demoMode: prev?.demoMode ?? false,
      }));
      setAccessModalReason(detail?.message || null);
      setIsAccessModalOpen(true);
    };
    window.addEventListener('vanikirana:unauthorized', handleUnauthorized);

    // Check for demo URL parameter e.g. ?order=golden or ?tab=inventory
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const tabParam = urlParams.get('tab') as ActiveTab | null;
      if (tabParam && ['billing', 'inventory', 'purchases', 'expenses', 'reorder', 'analytics'].includes(tabParam)) {
        setActiveTab(tabParam);
      }
      const orderParam = urlParams.get('order');
      if (orderParam) {
        if (orderParam === 'golden') {
          const text = 'Do kilo Aata, ek packet Britannia biscuit aur 500 gram refined tel';
          setTranscript(text);
          setSessions((prev) => {
            const next = [...prev];
            const idx = next.findIndex((s) => s.id === activeSessionId);
            if (idx >= 0) {
              next[idx] = { ...next[idx], lines: parseOrder(text, SEED_PRODUCTS) };
            }
            return next;
          });
        } else if (orderParam === 'ambiguous') {
          const text = 'બે કિલો ખાંડ અને અડધો કિલો તેલ';
          setTranscript(text);
          setSessions((prev) => {
            const next = [...prev];
            const idx = next.findIndex((s) => s.id === activeSessionId);
            if (idx >= 0) {
              next[idx] = { ...next[idx], lines: parseOrder(text, SEED_PRODUCTS) };
            }
            return next;
          });
        } else {
          setTranscript(orderParam);
          setSessions((prev) => {
            const next = [...prev];
            const idx = next.findIndex((s) => s.id === activeSessionId);
            if (idx >= 0) {
              next[idx] = { ...next[idx], lines: parseOrder(orderParam, SEED_PRODUCTS) };
            }
            return next;
          });
        }
      }
    } catch {
      // Ignore URL parsing errors
    }

    return () => {
      window.removeEventListener('vanikirana:unauthorized', handleUnauthorized);
    };
  }, []);

  const loadHistory = async () => {
    setIsLoadingHistory(true);
    try {
      const data = await fetchTransactions(20);
      setTransactions(data);
    } catch {
      // Offline fallback
    } finally {
      setIsLoadingHistory(false);
    }
  };

  // Helper to update active session
  const updateActiveSession = (updater: (sess: CustomerSession) => CustomerSession) => {
    setSessions((prev) =>
      prev.map((s) => (s.id === activeSessionId ? updater(s) : s))
    );
  };

  // Reference to latest state for async speech callbacks
  const activeSessionRef = useRef(activeSession);
  activeSessionRef.current = activeSession;
  const productsRef = useRef(products);
  productsRef.current = products;

  // Process incoming speech or text through Voice Intent Engine
  const processInputIntent = (text: string) => {
    if (!text.trim()) return;

    const currentSession = activeSessionRef.current;
    const currentProducts = productsRef.current;

    // Check if session is paused
    if (currentSession.state === 'PAUSED') {
      setIntentNotice({
        type: 'warning',
        message: 'Speech ignored: Customer session is PAUSED. Click "Resume Listening" to continue.',
      });
      return;
    }

    const voiceIntent = parseVoiceIntent(text, currentProducts, currentSession.lines);
    const { session: updatedSession, message } = applyVoiceIntent(
      currentSession,
      voiceIntent,
      currentProducts
    );

    setSessions((prev) =>
      prev.map((s) => (s.id === currentSession.id ? updatedSession : s))
    );

    if (message) {
      const isWarning =
        message.toLowerCase().includes('not found') ||
        message.toLowerCase().includes('paused') ||
        message.toLowerCase().includes('cannot');
      setIntentNotice({
        type: isWarning ? 'warning' : 'success',
        message,
      });
      // Clear notice after 6 seconds
      setTimeout(() => {
        setIntentNotice((curr) => (curr?.message === message ? null : curr));
      }, 6000);
    }
  };

  // Initialize Speech Recognition
  useEffect(() => {
    voiceCtrlRef.current = new VoiceRecognitionController(language, {
      onStart: () => {
        setIsListening(true);
        setErrorMessage(null);
      },
      onResult: (fullTranscript, isFinal, finalChunk) => {
        setTranscript(fullTranscript);
        // When a final utterance completes, immediately process that chunk via Voice Intent Engine
        if (isFinal && finalChunk && finalChunk.trim()) {
          processInputIntent(finalChunk.trim());
        }
      },
      onError: (err) => {
        setErrorMessage(err);
        setIsListening(false);
      },
      onEnd: () => {
        setIsListening(false);
      },
    });

    return () => {
      voiceCtrlRef.current?.stop();
    };
  }, []);

  // Update speech language
  const handleLanguageChange = (newLang: SupportedLanguage) => {
    setLanguage(newLang);
    voiceCtrlRef.current?.setLanguage(newLang);
  };

  // Toggle voice recognition
  const handleToggleListening = () => {
    if (isListening) {
      voiceCtrlRef.current?.stop();
      setIsListening(false);
    } else {
      if (activeSession.state === 'PAUSED') {
        updateActiveSession((s) => resumeSession(s));
      }
      voiceCtrlRef.current?.start();
    }
  };

  // Explicit Pause / Resume Listening
  const handlePauseListening = () => {
    updateActiveSession((s) => pauseSession(s));
    setIntentNotice({
      type: 'warning',
      message: 'Listening paused for Customer #' + activeSession.customerNumber + '. Speech is ignored.',
    });
  };

  const handleResumeListening = () => {
    updateActiveSession((s) => resumeSession(s));
    setIntentNotice({
      type: 'success',
      message: 'Listening resumed for Customer #' + activeSession.customerNumber,
    });
    if (!isListening) {
      voiceCtrlRef.current?.start();
    }
  };

  // Multi-Customer Session Actions
  const handleStartNewCustomer = () => {
    const nextNum = Math.max(...sessions.map((s) => s.customerNumber), 0) + 1;
    const newSess = createCustomerSession(nextNum);
    setSessions((prev) => [...prev, newSess]);
    setActiveSessionId(newSess.id);
    setTranscript('');
    voiceCtrlRef.current?.clearAccumulatedTranscript();
    setIntentNotice({
      type: 'success',
      message: `Started new Customer #${nextNum} session.`,
    });
  };

  const handleHoldSession = () => {
    updateActiveSession((s) => holdSession(s));
    setIntentNotice({
      type: 'warning',
      message: `Customer #${activeSession.customerNumber}'s order placed on HOLD.`,
    });
  };

  const handleSelectSession = (id: string) => {
    setActiveSessionId(id);
    const target = sessions.find((s) => s.id === id);
    if (target && target.state === 'HELD') {
      updateActiveSession((s) => resumeSession(s));
    }
    const sessionHistoryText = target ? target.transcriptHistory.join('\n') : '';
    setTranscript(sessionHistoryText);
    voiceCtrlRef.current?.setAccumulatedTranscript(sessionHistoryText);
    setIntentNotice(null);
  };

  const handleCancelOrder = () => {
    if (window.confirm(`Cancel order for Customer #${activeSession.customerNumber}?`)) {
      updateActiveSession((s) => cancelSession(s));
      setTranscript('');
      voiceCtrlRef.current?.clearAccumulatedTranscript();
      setIntentNotice({
        type: 'warning',
        message: `Customer #${activeSession.customerNumber}'s order was cancelled.`,
      });
    }
  };

  // Real-time bill computation with pure integer math
  const bill = useMemo(() => {
    return computeBill(activeSession.lines, products);
  }, [activeSession.lines, products]);

  // Unresolved lines count
  const unresolvedCount = useMemo(() => {
    return activeSession.lines.filter((l) => l.status !== 'matched').length;
  }, [activeSession.lines]);

  // Line item modifications
  const handleUpdateLine = (index: number, updated: Partial<ParsedLine>) => {
    updateActiveSession((sess) => {
      const nextLines = [...sess.lines];
      nextLines[index] = { ...nextLines[index], ...updated };
      return { ...sess, lines: nextLines, updatedAt: Date.now() };
    });
  };

  const handleDeleteLine = (index: number) => {
    updateActiveSession((sess) => ({
      ...sess,
      lines: sess.lines.filter((_, idx) => idx !== index),
      updatedAt: Date.now(),
    }));
  };

  const handleAddManualLine = () => {
    if (products.length === 0) return;
    const first = products[0];
    const newLine: ParsedLine = {
      rawText: first.name,
      productId: first.id,
      candidates: [first.id],
      qtyMilli: 1000,
      unit: first.baseUnit,
      status: 'matched',
    };
    updateActiveSession((sess) => ({
      ...sess,
      lines: [...sess.lines, newLine],
      updatedAt: Date.now(),
    }));
  };

  // Read Bill Aloud
  const handleReadAloud = async () => {
    if (bill.lines.length === 0) return;
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
      return;
    }

    setIsSpeaking(true);
    const announcement = formatBillAnnouncement(bill, language);
    await speakText(announcement, language);
    setIsSpeaking(false);
  };

  // Confirm and Save Transaction
  const handleConfirmSave = async () => {
    if (bill.hasUnresolved || bill.lines.length === 0) return;

    setIsSaving(true);
    setErrorMessage(null);
    try {
      const payload = {
        transcript: transcript || `Customer #${activeSession.customerNumber} Voice Order`,
        language: language.split('-')[0],
        lines: bill.lines.map((l) => ({
          productId: l.productId,
          qtyMilli: l.qtyMilli,
          unit: l.unit,
        })),
      };

      const result = await createTransaction(payload);
      const savedTx = result?.transaction;
      setJustSavedTx(savedTx || null);
      const txId = savedTx?.id || 'Saved';
      setSuccessBanner(
        `Customer #${activeSession.customerNumber} bill confirmed & saved successfully! (Tx ID: ${txId})`
      );

      // Refresh history
      await loadHistory();

      // Reset voice controller accumulated transcript & notifications
      setTranscript('');
      voiceCtrlRef.current?.clearAccumulatedTranscript();
      setIntentNotice(null);

      // Determine next session behavior:
      // Scenario A (Sequential Customers): If this was the only session, or all other sessions are completed,
      // prepare a fresh, empty billing session automatically for the next customer (Customer #N+1).
      // Scenario B (Multiple Concurrent Customers): If other active/held sessions exist, switch to the next open session.
      setSessions((prevSessions) => {
        // Mark current session completed
        const updated = prevSessions.map((s) =>
          s.id === activeSession.id ? completeSession(s) : s
        );

        // Filter for remaining uncompleted sessions
        const remainingOpen = updated.filter(
          (s) => s.id !== activeSession.id && s.state !== 'COMPLETED' && s.state !== 'CANCELLED'
        );

        if (remainingOpen.length > 0) {
          // Switch to first remaining concurrent customer
          setActiveSessionId(remainingOpen[0].id);
          return remainingOpen;
        } else {
          // Sequential workflow: create next fresh customer session automatically
          const nextCustNum = Math.max(...prevSessions.map((s) => s.customerNumber), 0) + 1;
          const freshSession = createCustomerSession(nextCustNum);
          setActiveSessionId(freshSession.id);
          return [freshSession];
        }
      });
    } catch (err: any) {
      if (err?.status === 401) {
        pendingSaveAfterUnlockRef.current = true;
        setAccessModalReason('Enter your store access code to confirm & save this bill.');
        setIsAccessModalOpen(true);
      } else {
        setErrorMessage(err.message || 'Failed to save transaction');
      }
    } finally {
      setIsSaving(false);
    }
  };

  // Handle Barcode Detection (Camera, USB Scanner, or Manual Search)
  const handleBarcodeScanned = async (barcode: string) => {
    const raw = barcode.trim();
    if (!raw) return;

    // Check local products in memory
    let matched = products.find(
      (p) =>
        (p.barcode && p.barcode === raw) ||
        p.id.toLowerCase() === raw.toLowerCase()
    );

    // If not found locally, query server database
    if (!matched) {
      try {
        matched = (await fetchProductByBarcode(raw)) || undefined;
        if (matched) {
          setProducts((prev) => (prev.some((p) => p.id === matched!.id) ? prev : [...prev, matched!]));
        }
      } catch { }
    }

    if (matched) {
      updateActiveSession((sess) => {
        const existingIdx = sess.lines.findIndex((l) => l.productId === matched!.id);
        if (existingIdx !== -1) {
          const nextLines = [...sess.lines];
          const curr = nextLines[existingIdx];
          nextLines[existingIdx] = {
            ...curr,
            qtyMilli: curr.qtyMilli + 1000,
          };
          return { ...sess, lines: nextLines, updatedAt: Date.now() };
        } else {
          const newLine: ParsedLine = {
            rawText: matched!.name,
            productId: matched!.id,
            candidates: [matched!.id],
            qtyMilli: 1000,
            unit: matched!.baseUnit,
            status: 'matched',
          };
          return { ...sess, lines: [...sess.lines, newLine], updatedAt: Date.now() };
        }
      });

      setIntentNotice({
        type: 'success',
        message: `Scanned: ${matched.name} (+1 ${matched.baseUnit} @ ₹${(matched.pricePaise / 100).toFixed(2)})`,
      });
      setIsScannerOpen(false);
    } else {
      setIntentNotice({
        type: 'warning',
        message: `Unknown Barcode '${raw}'. Tap Prices/Inventory to register this product.`,
      });
    }
  };

  // Hardware USB/Bluetooth Barcode Scanner Listener
  useEffect(() => {
    const cleanupScanner = initHardwareBarcodeListener({
      onScan: (code) => {
        handleBarcodeScanned(code);
      },
    });
    return () => {
      cleanupScanner();
    };
  }, [products]);

  // Handle product updates in inventory
  const handleUpdatePrice = async (id: string, newPricePaise: number) => {
    const updated = await updateProductPrice(id, newPricePaise);
    setProducts((prev) => prev.map((p) => (p.id === id ? updated : p)));
  };

  const handleUpdateProduct = async (id: string, updates: Partial<Product>) => {
    const updated = await apiUpdateProduct(id, updates);
    setProducts((prev) => prev.map((p) => (p.id === id ? updated : p)));
  };

  const handleCreateProduct = async (newProd: Partial<Product>) => {
    const created = await createProduct(newProd);
    setProducts((prev) => [...prev, created]);
  };

  const handleDeleteProduct = async (id: string) => {
    await apiDeleteProduct(id);
    setProducts((prev) => prev.filter((p) => p.id !== id));
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F3] text-gray-900">
      {/* Header with Multi-Customer Session Tabs & Business Module Navigation */}
      <Header
        language={language}
        onLanguageChange={handleLanguageChange}
        onOpenHistory={() => setIsHistoryOpen(true)}
        onOpenInventory={() => setActiveTab('inventory')}
        onOpenScanner={() => setIsScannerOpen(true)}
        historyCount={transactions.length}
        sessions={sessions}
        activeSessionId={activeSessionId}
        onSelectSession={handleSelectSession}
        onNewCustomer={handleStartNewCustomer}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        reorderCount={reorderCount}
        authStatus={authStatus}
        onOpenAccessModal={() => {
          pendingSaveAfterUnlockRef.current = false;
          setAccessModalReason(null);
          setIsAccessModalOpen(true);
        }}
        onLockStore={() => {
          setStoreAccessCode(null);
          setAuthStatus((prev) =>
            prev ? { ...prev, authorized: false } : { requiresAccessCode: true, authorized: false, demoMode: false }
          );
        }}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-5">
        {/* Success Banner with Immediate Print / View Actions */}
        {successBanner && (
          <div className="p-3.5 sm:p-4 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm animate-fade-in">
            <div className="flex items-center gap-2 font-semibold text-xs sm:text-sm">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>{successBanner}</span>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              {justSavedTx && (
                <>
                  <button
                    onClick={() => {
                      setViewingTx(justSavedTx);
                      setViewingFormat('a4');
                    }}
                    className="px-2.5 py-1 text-xs font-bold rounded-lg bg-[#0B5D3B] hover:bg-[#0F764C] text-white shadow-xs transition"
                  >
                    View Bill
                  </button>
                  <button
                    onClick={() => {
                      setViewingTx(justSavedTx);
                      setViewingFormat('thermal');
                    }}
                    className="px-2.5 py-1 text-xs font-bold rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs transition"
                  >
                    Thermal Receipt
                  </button>
                </>
              )}
              <button
                onClick={() => {
                  setSuccessBanner(null);
                  setJustSavedTx(null);
                }}
                className="text-emerald-700 hover:text-emerald-900 font-bold px-2 py-0.5 text-xs"
              >
                ✕
              </button>
            </div>
          </div>
        )}

        {/* Tab 1: Billing Counter (Default Core Workspace) */}
        {activeTab === 'billing' && (
          <>
            {/* Voice Input Mic Panel with Pause/Resume, Hold, New Customer */}
            <MicPanel
              isListening={isListening}
              onToggleListening={handleToggleListening}
              language={language}
              errorMessage={errorMessage}
              onClearError={() => setErrorMessage(null)}
              sessionState={activeSession.state}
              customerNumber={activeSession.customerNumber}
              onPauseListening={handlePauseListening}
              onResumeListening={handleResumeListening}
              onHoldOrder={handleHoldSession}
              onStartNewCustomer={handleStartNewCustomer}
              onCancelOrder={handleCancelOrder}
            />

            {/* Editable Transcript */}
            <Transcript
              transcript={transcript}
              onChange={(val) => {
                setTranscript(val);
                voiceCtrlRef.current?.setAccumulatedTranscript(val);
              }}
              onParse={() => {
                if (transcript.trim()) {
                  processInputIntent(transcript);
                }
              }}
              onClear={() => {
                setTranscript('');
                voiceCtrlRef.current?.clearAccumulatedTranscript();
                setSuccessBanner(null);
              }}
              isListening={isListening}
            />

            {/* Itemized Bill Table */}
            <BillTable
              lines={activeSession.lines}
              products={products}
              onUpdateLine={handleUpdateLine}
              onDeleteLine={handleDeleteLine}
              onAddManualLine={handleAddManualLine}
              onOpenScanner={() => setIsScannerOpen(true)}
              customerNumber={activeSession.customerNumber}
              sessionState={activeSession.state}
              intentNotice={intentNotice}
            />

            {/* Total & Action Bar */}
            <TotalBar
              bill={bill}
              onReadAloud={handleReadAloud}
              onConfirmSave={handleConfirmSave}
              isSaving={isSaving}
              isSpeaking={isSpeaking}
              unresolvedCount={unresolvedCount}
            />
          </>
        )}

        {/* Tab 2: Smart Inventory & Price Catalog */}
        {activeTab === 'inventory' && (
          <div className="bg-white rounded-3xl p-5 sm:p-7 shadow-sm border border-gray-200">
            <InventoryDrawer
              isOpen={true}
              isModal={false}
              products={products}
              onUpdatePrice={handleUpdatePrice}
              onUpdateProduct={handleUpdateProduct}
              onCreateProduct={handleCreateProduct}
              onDeleteProduct={handleDeleteProduct}
            />
          </div>
        )}

        {/* Tab 3: New Stock / Purchases Entry */}
        {activeTab === 'purchases' && (
          <PurchasesView
            products={products}
            onStockUpdated={() => {
              fetchProducts().then((data) => {
                if (data && data.length > 0) setProducts(data);
              });
              fetchReorderList().then((items) => {
                if (items) setReorderCount(items.length);
              }).catch(() => { });
            }}
            initialProductId={prefilledPurchase.productId}
            initialQtyMilli={prefilledPurchase.qtyMilli}
          />
        )}

        {/* Tab 4: Expense Management */}
        {activeTab === 'expenses' && (
          <ExpensesView />
        )}

        {/* Tab 5: Smart Reorder List */}
        {activeTab === 'reorder' && (
          <ReorderListView
            onQuickOrder={(productId, suggestedQtyMilli) => {
              setPrefilledPurchase({ productId, qtyMilli: suggestedQtyMilli });
              setActiveTab('purchases');
            }}
          />
        )}

        {/* Tab 6: Monthly Business Analytics & Reports */}
        {activeTab === 'analytics' && (
          <AnalyticsView />
        )}
      </main>

      {/* Slide-over Drawers */}
      <HistoryDrawer
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        transactions={transactions}
        isLoading={isLoadingHistory}
        onViewBill={(tx, format) => {
          setViewingTx(tx);
          setViewingFormat(format || 'a4');
        }}
      />

      <InventoryDrawer
        isOpen={isInventoryOpen}
        onClose={() => setIsInventoryOpen(false)}
        products={products}
        onUpdatePrice={handleUpdatePrice}
        onUpdateProduct={handleUpdateProduct}
        onCreateProduct={handleCreateProduct}
        onDeleteProduct={handleDeleteProduct}
      />

      {/* Barcode Scanner Modal (Camera & Simulated Scanner) */}
      <BarcodeScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onBarcodeDetected={handleBarcodeScanned}
        products={products}
      />

      {/* Bill & Receipt Viewer Modal */}
      <BillModal
        transaction={viewingTx}
        onClose={() => setViewingTx(null)}
        initialFormat={viewingFormat}
      />

      {/* Store Access Code Modal */}
      <AccessCodeModal
        isOpen={isAccessModalOpen}
        onClose={() => {
          pendingSaveAfterUnlockRef.current = false;
          setIsAccessModalOpen(false);
        }}
        reasonMessage={accessModalReason}
        onVerified={() => {
          setIsAccessModalOpen(false);
          setAccessModalReason(null);
          setErrorMessage(null);
          setAuthStatus((prev) => ({
            requiresAccessCode: prev?.requiresAccessCode ?? true,
            authorized: true,
            demoMode: prev?.demoMode ?? false,
          }));
          if (pendingSaveAfterUnlockRef.current) {
            pendingSaveAfterUnlockRef.current = false;
            handleConfirmSave();
          }
        }}
      />
    </div>
  );
};
