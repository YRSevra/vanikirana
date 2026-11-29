import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Camera,
  Barcode as BarcodeIcon,
  Search,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Plus,
} from 'lucide-react';
import { isBarcodeDetectorSupported } from '../lib/barcodeScanner';
import { Product } from '../../shared/types';

interface BarcodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onBarcodeDetected: (barcode: string) => void;
  products: Product[];
  onAddNewProductWithBarcode?: (barcode: string) => void;
}

export const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({
  isOpen,
  onClose,
  onBarcodeDetected,
  products,
  onAddNewProductWithBarcode,
}) => {
  const [manualCode, setManualCode] = useState('');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [lastScanned, setLastScanned] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animFrameRef = useRef<number | null>(null);

  // Demo chips for quick testing during evaluation
  const demoChips = [
    { label: 'Maggi (8901058852274)', code: '8901058852274' },
    { label: 'Parle-G (8901719101031)', code: '8901719101031' },
    { label: 'Britannia (8901063012212)', code: '8901063012212' },
    { label: 'Tata Salt (8904043901004)', code: '8904043901004' },
    { label: 'Refined Oil (8901234001004)', code: '8901234001004' },
    { label: 'Unknown Barcode (89099998888)', code: '89099998888' },
  ];

  // Start Camera
  const startCamera = async () => {
    setCameraError(null);
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Camera access is not supported by your browser.');
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setIsCameraActive(true);
        startScanningLoop();
      }
    } catch (err: any) {
      setCameraError(
        err.name === 'NotAllowedError'
          ? 'Camera permission was denied. Please allow camera access or use manual input below.'
          : err.message || 'Unable to access camera.'
      );
      setIsCameraActive(false);
    }
  };

  // Stop Camera
  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    setIsCameraActive(false);
  };

  // Barcode Detection Loop
  const startScanningLoop = () => {
    if (!isBarcodeDetectorSupported()) {
      return;
    }

    try {
      const barcodeDetector = new (window as any).BarcodeDetector({
        formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'qr_code'],
      });

      const detectFrame = async () => {
        if (videoRef.current && videoRef.current.readyState === videoRef.current.HAVE_ENOUGH_DATA) {
          try {
            const barcodes = await barcodeDetector.detect(videoRef.current);
            if (barcodes.length > 0) {
              const raw = barcodes[0].rawValue;
              if (raw && raw !== lastScanned) {
                setLastScanned(raw);
                handleBarcodeMatched(raw);
                return;
              }
            }
          } catch (e) {
            // Frame skip
          }
        }
        animFrameRef.current = requestAnimationFrame(detectFrame);
      };

      animFrameRef.current = requestAnimationFrame(detectFrame);
    } catch {
      // BarcodeDetector initialization fallback
    }
  };

  const handleBarcodeMatched = (code: string) => {
    // Audio / Haptic feedback
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(80);
    }
    onBarcodeDetected(code);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    handleBarcodeMatched(manualCode.trim());
    setManualCode('');
  };

  useEffect(() => {
    if (isOpen) {
      startCamera();
    } else {
      stopCamera();
      setLastScanned(null);
    }
    return () => {
      stopCamera();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-4 bg-[#0B5D3B] text-white flex items-center justify-between shadow">
          <div className="flex items-center gap-2">
            <BarcodeIcon className="w-5 h-5 text-emerald-300" />
            <h2 className="text-base font-bold tracking-tight">Barcode Scanner & Lookup</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-white/10 text-white/80 hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-6 space-y-4">
          {/* Camera Viewport */}
          <div className="relative rounded-xl overflow-hidden bg-black aspect-video flex items-center justify-center border border-gray-200 shadow-inner">
            <video
              ref={videoRef}
              className={`w-full h-full object-cover ${isCameraActive ? 'block' : 'hidden'}`}
              playsInline
              muted
            />

            {/* Scanning Overlay Reticle */}
            {isCameraActive && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-48 h-28 border-2 border-emerald-400 rounded-lg shadow-[0_0_15px_rgba(16,185,129,0.5)] relative">
                  <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-red-500/80 animate-pulse" />
                </div>
              </div>
            )}

            {!isCameraActive && (
              <div className="text-center p-6 text-gray-400">
                <Camera className="w-10 h-10 mx-auto mb-2 text-gray-500" />
                <p className="text-xs font-semibold">
                  {cameraError || 'Camera inactive. Click retry or use manual search below.'}
                </p>
                {cameraError && (
                  <button
                    onClick={startCamera}
                    className="mt-3 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold rounded-lg transition"
                  >
                    Retry Camera
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Quick Demo Chips */}
          <div>
            <div className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>Quick Test Barcodes (Click to simulate scan):</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {demoChips.map((chip) => (
                <button
                  key={chip.code}
                  onClick={() => handleBarcodeMatched(chip.code)}
                  className="text-xs px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-[#0B5D3B] border border-emerald-200/90 font-medium transition"
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          {/* Manual Input Form */}
          <form onSubmit={handleManualSubmit} className="pt-2 border-t border-gray-100">
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Manual Barcode or Product Code
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="e.g. 8901058852274, 1001, p-maggi..."
                className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
              />
              <button
                type="submit"
                disabled={!manualCode.trim()}
                className="px-4 py-2 bg-[#0B5D3B] hover:bg-[#0F764C] text-white text-xs font-bold rounded-xl transition disabled:opacity-40"
              >
                Scan / Add
              </button>
            </div>
          </form>

          {/* Hardware Barcode Scanner Note */}
          <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-xl text-xs text-blue-900 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Hardware USB/Bluetooth Scanners:</span> You can also scan directly from the main billing screen anytime with a physical scanner gun. Keystrokes are automatically recognized!
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
