/**
 * Browser SpeechSynthesis wrapper.
 * Reads bills aloud to shopkeepers and customers in Hindi, Gujarati, or English.
 */

import { Bill } from '../../shared/types';
import { SupportedLanguage } from './speechRecognition';

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function formatBillAnnouncement(bill: Bill, language: SupportedLanguage): string {
  const rupees = Math.floor(bill.totalPaise / 100);
  const paise = bill.totalPaise % 100;
  const priceStr = paise > 0 ? `${rupees} रुपये ${paise} पैसे` : `${rupees} रुपये`;

  if (language === 'hi-IN') {
    let text = `कुल बिल ${priceStr} हुआ। `;
    for (const line of bill.lines) {
      const lineRupees = Math.floor(line.lineTotalPaise / 100);
      const qty = line.qtyMilli / 1000;
      text += `${line.name}, ${qty} ${line.unit}, ${lineRupees} रुपये। `;
    }
    return text;
  }

  if (language === 'gu-IN') {
    const guPriceStr = paise > 0 ? `${rupees} રૂપિયા ${paise} પૈસા` : `${rupees} રૂપિયા`;
    let text = `કુલ બિલ ${guPriceStr} થયું. `;
    for (const line of bill.lines) {
      const lineRupees = Math.floor(line.lineTotalPaise / 100);
      const qty = line.qtyMilli / 1000;
      text += `${line.name}, ${qty} ${line.unit}, ${lineRupees} રૂપિયા. `;
    }
    return text;
  }

  // English fallback
  const enPriceStr = paise > 0 ? `₹${rupees}.${paise.toString().padStart(2, '0')}` : `₹${rupees}`;
  let text = `Total bill is ${enPriceStr}. `;
  for (const line of bill.lines) {
    const lineRupees = Math.floor(line.lineTotalPaise / 100);
    const qty = line.qtyMilli / 1000;
    text += `${line.name}, ${qty} ${line.unit}, ${lineRupees} rupees. `;
  }
  return text;
}

export function speakText(text: string, language: SupportedLanguage): Promise<void> {
  return new Promise((resolve) => {
    if (!isSpeechSynthesisSupported() || !text) {
      resolve();
      return;
    }

    // Cancel any ongoing speech
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language;
    utterance.rate = 0.95; // Natural speaking rate for shop announcements

    // Attempt to select native matching voice if available
    const voices = window.speechSynthesis.getVoices();
    const matchingVoice = voices.find((v) => v.lang.startsWith(language.split('-')[0]));
    if (matchingVoice) {
      utterance.voice = matchingVoice;
    }

    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();

    window.speechSynthesis.speak(utterance);
  });
}

export function stopSpeaking(): void {
  if (isSpeechSynthesisSupported()) {
    window.speechSynthesis.cancel();
  }
}
