/**
 * Browser Web Speech API Speech Recognition Wrapper with Persistent Session Support.
 *
 * Requirements:
 * - Persistent listening across silence pauses (3s, 5s, 10s, 30s).
 * - Automatic restart on browser silence timeouts when active session is listening.
 * - Explicit manual pause/stop by the shopkeeper.
 * - Never resets previously confirmed items.
 */

export type SupportedLanguage = 'hi-IN' | 'gu-IN' | 'en-IN';

export interface SpeechRecognitionCallbacks {
  onStart?: () => void;
  // onResult sends:
  // - fullTranscript: cumulative string of all finalized + current interim speech
  // - isFinal: true when the current segment is finalized
  // - finalChunk: newly finalized segment text only (when isFinal === true)
  onResult?: (fullTranscript: string, isFinal: boolean, finalChunk?: string) => void;
  onError?: (error: string) => void;
  onEnd?: () => void;
}

declare global {
  interface Window {
    SpeechRecognition?: any;
    webkitSpeechRecognition?: any;
  }
}

export function isSpeechRecognitionSupported(): boolean {
  return typeof window !== 'undefined' && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export class VoiceRecognitionController {
  private recognition: any | null = null;
  private isListening = false;
  private desiredListening = false;
  private currentLanguage: SupportedLanguage = 'hi-IN';
  private callbacks: SpeechRecognitionCallbacks = {};
  private restartTimeout: any = null;
  private accumulatedFinalTranscript = '';

  constructor(lang: SupportedLanguage = 'hi-IN', callbacks: SpeechRecognitionCallbacks = {}) {
    this.currentLanguage = lang;
    this.callbacks = callbacks;
    this.initRecognition();
  }

  private initRecognition() {
    if (!isSpeechRecognitionSupported()) return;

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    this.recognition = new SpeechRec();
    this.recognition.continuous = true;
    this.recognition.interimResults = true;
    this.recognition.lang = this.currentLanguage;

    this.recognition.onstart = () => {
      this.isListening = true;
      this.callbacks.onStart?.();
    };

    this.recognition.onresult = (event: any) => {
      let interimTranscript = '';
      let newlyFinalTranscript = '';

      for (let i = event.resultIndex; i < event.results.length; ++i) {
        const item = event.results[i];
        if (item.isFinal) {
          newlyFinalTranscript += item[0].transcript;
        } else {
          interimTranscript += item[0].transcript;
        }
      }

      newlyFinalTranscript = newlyFinalTranscript.trim();
      interimTranscript = interimTranscript.trim();

      if (newlyFinalTranscript) {
        // Append newly finalized text to session buffer
        if (this.accumulatedFinalTranscript) {
          this.accumulatedFinalTranscript += ' ' + newlyFinalTranscript;
        } else {
          this.accumulatedFinalTranscript = newlyFinalTranscript;
        }
        this.callbacks.onResult?.(
          this.accumulatedFinalTranscript,
          true,
          newlyFinalTranscript
        );
      } else if (interimTranscript) {
        const liveDisplay = this.accumulatedFinalTranscript
          ? `${this.accumulatedFinalTranscript} ${interimTranscript}`
          : interimTranscript;
        this.callbacks.onResult?.(liveDisplay, false);
      }
    };

    this.recognition.onerror = (event: any) => {
      let message = 'Speech recognition error';
      if (event.error === 'not-allowed') {
        this.desiredListening = false;
        message = 'Microphone permission denied. Please allow microphone access in your browser settings.';
        this.callbacks.onError?.(message);
      } else if (event.error === 'network') {
        this.desiredListening = false;
        message = 'Network error: speech recognition service could not be reached.';
        this.callbacks.onError?.(message);
      } else if (event.error === 'no-speech') {
        // No speech detected during pause — completely normal in Kirana shop workflow.
        // Do NOT treat silence as a fatal error or reset.
        return;
      }
    };

    this.recognition.onend = () => {
      this.isListening = false;
      this.callbacks.onEnd?.();

      // If the shopkeeper desires persistent listening, auto-restart smoothly after silence
      if (this.desiredListening) {
        if (this.restartTimeout) clearTimeout(this.restartTimeout);
        this.restartTimeout = setTimeout(() => {
          if (this.desiredListening) {
            try {
              this.recognition.start();
            } catch (err) {
              // Ignore if already active
            }
          }
        }, 150);
      }
    };
  }

  public setLanguage(lang: SupportedLanguage) {
    this.currentLanguage = lang;
    if (this.recognition) {
      this.recognition.lang = lang;
    }
  }

  public clearAccumulatedTranscript() {
    this.accumulatedFinalTranscript = '';
  }

  public setAccumulatedTranscript(text: string) {
    this.accumulatedFinalTranscript = text.trim();
  }

  public start() {
    if (!this.recognition) {
      this.callbacks.onError?.('Speech recognition is not supported in this browser. Please use Google Chrome or type your order.');
      return;
    }
    this.desiredListening = true;
    if (this.isListening) return;

    try {
      this.recognition.start();
    } catch (err: any) {
      console.warn('[Speech] Start error:', err);
    }
  }

  public stop() {
    this.desiredListening = false;
    if (this.restartTimeout) clearTimeout(this.restartTimeout);
    if (this.recognition && this.isListening) {
      try {
        this.recognition.stop();
      } catch (err) {
        // Ignored
      }
    }
  }

  public getListeningState(): boolean {
    return this.isListening;
  }
}
