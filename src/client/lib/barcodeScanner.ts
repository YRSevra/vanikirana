// VaniKirana — USB / Bluetooth Keyboard-Wedge Barcode Scanner Listener
// Standard barcode scanners emulate high-speed keyboard input (< 50ms per key) followed by Enter.

export interface BarcodeScannerOptions {
  onScan: (barcode: string) => void;
  minChars?: number;
  maxIntervalMs?: number;
}

export function initHardwareBarcodeListener({
  onScan,
  minChars = 3,
  maxIntervalMs = 60,
}: BarcodeScannerOptions): () => void {
  if (typeof window === 'undefined') return () => {};

  let buffer = '';
  let lastKeyTime = 0;

  const handleKeyDown = (e: KeyboardEvent) => {
    const now = Date.now();
    const interval = now - lastKeyTime;
    lastKeyTime = now;

    // Check if target is an interactive form element (input/textarea)
    const target = e.target as HTMLElement | null;
    const isEditingInput =
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable);

    if (e.key === 'Enter') {
      if (buffer.length >= minChars) {
        // High confidence barcode scan
        const barcode = buffer.trim();
        buffer = '';
        if (isEditingInput) {
          // If scanner hit Enter while inside an input, prevent submitting
          e.preventDefault();
        }
        onScan(barcode);
      } else {
        buffer = '';
      }
      return;
    }

    // Barcode characters are typically alphanumeric or standard punctuation
    if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
      if (interval > maxIntervalMs) {
        // Human typing is much slower (> 80-150ms). Reset buffer if too slow.
        buffer = e.key;
      } else {
        buffer += e.key;
      }
    }
  };

  window.addEventListener('keydown', handleKeyDown, true);

  return () => {
    window.removeEventListener('keydown', handleKeyDown, true);
  };
}

/**
 * Checks if the browser natively supports the BarcodeDetector API
 */
export function isBarcodeDetectorSupported(): boolean {
  return typeof window !== 'undefined' && 'BarcodeDetector' in window;
}
