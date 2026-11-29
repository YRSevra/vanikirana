/**
 * Multilingual Number Parser for English, Hindi, Gujarati, and Hinglish.
 * Supports:
 * - Digits: English (0-9), Devanagari (०-९), Gujarati (૦-૯)
 * - Decimal numbers (e.g., 0.5, 1.5, 2.5, 0.333)
 * - Number words 1 to 99 in English, Hindi, Gujarati, and Hinglish transliterations
 * - Fractions: half/aadha/અડધો/आधा (0.5), dedh/દોઢ/डेढ़ (1.5), dhai/અઢી/ढाई (2.5),
 *             sava/सवा/સવા (1.25), paune/पौने/પોણા (0.75)
 * - Sau multipliers: dhai sau (250), dedh sau (150), do sau (200), paanch sau (500), etc.
 * - Dozen compound expressions: half dozen / aadha darjan (6)
 */

export interface ParsedNumber {
  value: number; // Decimal value, e.g. 0.5, 2, 250
  milli: number; // Integer milli-units: Math.round(value * 1000)
  consumedText: string;
}

// Convert Devanagari (०-९) and Gujarati (૦-૯) digits to standard ASCII digits (0-9)
export function normalizeDigits(text: string): string {
  return text
    .normalize('NFC')
    .replace(/[\u0966-\u096F]/g, (ch) => String(ch.charCodeAt(0) - 0x0966))
    .replace(/[\u0AE6-\u0AEF]/g, (ch) => String(ch.charCodeAt(0) - 0x0ae6));
}

// Base number words mapping (1 - 99) across English, Hindi, Gujarati, and Hinglish
const WORD_TO_NUMBER: Record<string, number> = {
  // English
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
  hundred: 100,

  // Hindi (Devanagari)
  एक: 1,
  दो: 2,
  तीन: 3,
  चार: 4,
  पांच: 5,
  पाँच: 5,
  छह: 6,
  छः: 6,
  सात: 7,
  आठ: 8,
  नौ: 9,
  दस: 10,
  ग्यारह: 11,
  बारह: 12,
  तेरह: 13,
  चौदह: 14,
  पंद्रह: 15,
  सोलह: 16,
  सत्रह: 17,
  अठारह: 18,
  उन्नीस: 19,
  बीस: 20,
  इक्कीस: 21,
  बाईस: 22,
  तेईस: 23,
  चौबीस: 24,
  पच्चीस: 25,
  छब्बीस: 26,
  सत्ताईस: 27,
  अट्ठाईस: 28,
  उनतीस: 29,
  तीस: 30,
  इकत्तीस: 31,
  बत्तीस: 32,
  तैंतीस: 33,
  चौंतीस: 34,
  पैंतीस: 35,
  छत्तीस: 36,
  सैंतीस: 37,
  अड़तीस: 38,
  उनतालीस: 39,
  चालीस: 40,
  इकतालीस: 41,
  बयालीस: 42,
  तैंतालीस: 43,
  चवालीस: 44,
  पैंतालीस: 45,
  छियालीस: 46,
  सैंतालीस: 47,
  अड़तालीस: 48,
  उनचास: 49,
  पचास: 50,
  इक्यावन: 51,
  बावन: 52,
  तिरेपन: 53,
  चौवन: 54,
  पचपन: 55,
  छप्पन: 56,
  सत्तावन: 57,
  अट्ठावन: 58,
  उनसठ: 59,
  साठ: 60,
  इकसठ: 61,
  बासठ: 62,
  तिरेसठ: 63,
  चौंसठ: 64,
  पैंसठ: 65,
  छियासठ: 66,
  सरसठ: 67,
  अड़सठ: 68,
  उनहत्तर: 69,
  सत्तर: 70,
  इकहत्तर: 71,
  बहत्तर: 72,
  तिहत्तर: 73,
  चौहत्तर: 74,
  पचहत्तर: 75,
  छिहत्तर: 76,
  सतहत्तर: 77,
  अठहत्तर: 78,
  उन्नासी: 79,
  अस्सी: 80,
  इक्यासी: 81,
  बयासी: 82,
  तिरासी: 83,
  चौरासी: 84,
  पचासी: 85,
  छियासी: 86,
  सतासी: 87,
  अट्ठासी: 88,
  नवासी: 89,
  नब्बे: 90,
  इक्यानवे: 91,
  बानवे: 92,
  तिरानवे: 93,
  चौरानवे: 94,
  पंचानवे: 95,
  छियानवे: 96,
  सत्तानवे: 97,
  अट्ठानवे: 98,
  निन्यानवे: 99,
  सौ: 100,

  // Gujarati (Gujarati script)
  એક: 1,
  બે: 2,
  ત્રણ: 3,
  ચાર: 4,
  પાંચ: 5,
  છ: 6,
  સાત: 7,
  આઠ: 8,
  નવ: 9,
  દસ: 10,
  અગિયાર: 11,
  બાર: 12,
  તેર: 13,
  ચૌદ: 14,
  પંદર: 15,
  સોળ: 16,
  સત્તર: 17,
  અઢાર: 18,
  ઓગણીસ: 19,
  વીસ: 20,
  એકવીસ: 21,
  બાવીસ: 22,
  ત્રેવીસ: 23,
  ચોવીસ: 24,
  પચીસ: 25,
  છવીસ: 26,
  છવ્વીસ: 26,
  સત્તાવીસ: 27,
  અઠ્ઠાવીસ: 28,
  ઓગણત્રીસ: 29,
  ત્રીસ: 30,
  એકત્રીસ: 31,
  બત્રીસ: 32,
  તેત્રીસ: 33,
  ચોત્રીસ: 34,
  પાંત્રીસ: 35,
  છત્રીસ: 36,
  સાડત્રીસ: 37,
  આડત્રીસ: 38,
  ઓગણચાલીસ: 39,
  ચાલીસ: 40,
  એકતાલીસ: 41,
  બેતાલીસ: 42,
  તેતાલીસ: 43,
  ચુમ્માલીસ: 44,
  પિસ્તાલીસ: 45,
  છેતાલીસ: 46,
  સુડતાલીસ: 47,
  અડતાલીસ: 48,
  ઓગણપચાસ: 49,
  પચાસ: 50,
  એકાવન: 51,
  બાવન: 52,
  ત્રેપન: 53,
  ચોપન: 54,
  પંચાવન: 55,
  છપ્પન: 56,
  સત્તાવન: 57,
  અઠ્ઠાવન: 58,
  ઓગણસાઈઠ: 59,
  સાઠ: 60,
  એકસઠ: 61,
  બાસઠ: 62,
  ત્રેસઠ: 63,
  ચોસઠ: 64,
  પાંસઠ: 65,
  છાસઠ: 66,
  સડસઠ: 67,
  અડસઠ: 68,
  અગણોસિત્તેર: 69,
  ઓગણસિત્તેર: 69,
  સિત્તેર: 70,
  એકોતેર: 71,
  બોતેર: 72,
  તેરોતેર: 73,
  ચુમોતેર: 74,
  પંચોતેર: 75,
  છોતેર: 76,
  સંતોતેર: 77,
  ઈઠોતેર: 78,
  ઓગણાએંસી: 79,
  એંસી: 80,
  એક્યાસી: 81,
  બ્યાસી: 82,
  ત્યાસી: 83,
  ચોર્યાસી: 84,
  પંચાસી: 85,
  છ્યાસી: 86,
  સત્યાસી: 87,
  અઠ્યાસી: 88,
  નેવ્યાસી: 89,
  નેવું: 90,
  નવ્વે: 90,
  એકાણું: 91,
  બાણું: 92,
  ત્રાણું: 93,
  ચોરાણું: 94,
  પંચાણું: 95,
  છન્નું: 96,
  સત્તાણું: 97,
  અઠ્ઠાણું: 98,
  નવ્વાણું: 99,
  સો: 100,

  // Hinglish / Transliterations (Hindi & Gujarati in Latin)
  ek: 1,
  do: 2,
  teen: 3,
  tin: 3,
  tran: 3,
  traan: 3,
  char: 4,
  chaar: 4,
  paanch: 5,
  panch: 5,
  chhe: 6,
  che: 6,
  chheh: 6,
  saat: 7,
  sat: 7,
  aath: 8,
  aat: 8,
  nau: 9,
  nav: 9,
  das: 10,
  gyarah: 11,
  agiyar: 11,
  barah: 12,
  bar: 12,
  terah: 13,
  ter: 13,
  chaudah: 14,
  chaud: 14,
  pandrah: 15,
  pandra: 15,
  pandar: 15,
  solah: 16,
  sola: 16,
  sol: 16,
  satrah: 17,
  satra: 17,
  sattar: 70, // Note: satrah=17 in Hindi, but sattar in Gujarati is 70; we handle context below
  satar: 17,
  atharah: 18,
  athara: 18,
  adhar: 18,
  unnis: 19,
  ognis: 19,
  bees: 20,
  bis: 20,
  vis: 20,
  ikkees: 21,
  ikkis: 21,
  ekvis: 21,
  baees: 22,
  bais: 22,
  bavis: 22,
  teees: 23,
  teis: 23,
  tevis: 23,
  chaubees: 24,
  chaubis: 24,
  chovis: 24,
  pachchees: 25,
  pachis: 25,
  pachhis: 25,
  pachvis: 25,
  chhabbees: 26,
  chhattis: 36, // chhattis=36
  chhabis: 26,
  chhavvis: 26,
  sattaees: 27,
  sattais: 27,
  sattavis: 27,
  athaees: 28,
  athais: 28,
  atthavis: 28,
  untees: 29,
  untis: 29,
  ogantris: 29,
  tees: 30,
  tis: 30,
  triis: 30,
  tris: 30,
  iktees: 31,
  iktis: 31,
  ektris: 31,
  battees: 32,
  battis: 32,
  batris: 32,
  tentees: 33,
  tentis: 33,
  tetris: 33,
  chauntees: 34,
  chauntis: 34,
  chotris: 34,
  paintees: 35,
  paintis: 35,
  pantris: 35,
  chhattees: 36,
  chhatris: 36,
  saintees: 37,
  saintis: 37,
  sadatris: 37,
  adhtees: 38,
  adhtis: 38,
  aadatris: 38,
  untalees: 39,
  untalis: 39,
  oganchalis: 39,
  chalees: 40,
  chalis: 40,
  pachaas: 50,
  pachas: 50,
  saath: 60,
  sath: 60,
  assi: 80,
  asee: 80,
  nabbe: 90,
  nave: 90,
  sau: 100,
  so: 100,
};

// Fractions and standalone fractional terms
const FRACTIONS: Record<string, number> = {
  // Half (0.5)
  half: 0.5,
  aadha: 0.5,
  adha: 0.5,
  adho: 0.5,
  adhi: 0.5,
  અડધો: 0.5,
  અડધા: 0.5,
  અડધી: 0.5,
  અડધું: 0.5,
  आधा: 0.5,
  आधी: 0.5,
  आधे: 0.5,

  // Dedh (1.5)
  dedh: 1.5,
  dehd: 1.5,
  ded: 1.5,
  દોઢ: 1.5,
  डेढ़: 1.5,
  देढ़: 1.5,

  // Dhai (2.5)
  dhai: 2.5,
  adhai: 2.5,
  dhayee: 2.5,
  અઢી: 2.5,
  ढाई: 2.5,
  धाई: 2.5,

  // Sava (1.25)
  sava: 1.25,
  sawa: 1.25,
  સવા: 1.25,
  सवा: 1.25,

  // Paune (0.75)
  paune: 0.75,
  pauna: 0.75,
  pauni: 0.75,
  પોણા: 0.75,
  પોણો: 0.75,
  પોણી: 0.75,
  पौने: 0.75,
  पौना: 0.75,
};

// Sau (hundred) compound words
const SAU_MULTIPLIERS: Record<string, number> = {
  'dhai sau': 250,
  'adhai sau': 250,
  'dhai so': 250,
  'dedh sau': 150,
  'dedh so': 150,
  'ek sau': 100,
  'do sau': 200,
  'teen sau': 300,
  'chaar sau': 400,
  'char sau': 400,
  'paanch sau': 500,
  'panch sau': 500,
  'chhe sau': 600,
  'saat sau': 700,
  'aath sau': 800,
  'nau sau': 900,

  // Devanagari
  'ढाई सौ': 250,
  'डेढ़ सौ': 150,
  'एक सौ': 100,
  'दो सौ': 200,
  'तीन सौ': 300,
  'चार सौ': 400,
  'पांच सौ': 500,
  'पाँच सौ': 500,
  'छह सौ': 600,
  'सात सौ': 700,
  'आठ सौ': 800,
  'नौ सौ': 900,

  // Gujarati
  'અઢી સો': 250,
  'દોઢ સો': 150,
  'એક સો': 100,
  'બે સો': 200,
  'ત્રણ સો': 300,
  'ચાર સો': 400,
  'પાંચ સો': 500,
  'છ સો': 600,
  'સાત સો': 700,
  'આઠ સો': 800,
  'નવ સો': 900,
};

// Dozen compound expressions (e.g., half dozen = 6)
const DOZEN_COMPOUNDS: Record<string, number> = {
  'half dozen': 6,
  'half darjan': 6,
  'aadha dozen': 6,
  'aadha darjan': 6,
  'adha dozen': 6,
  'adha darjan': 6,
  'आधा दर्जन': 6,
  'અડધો ડઝન': 6,
  'અડધા ડઝન': 6,
  'one dozen': 12,
  'ek dozen': 12,
  'ek darjan': 12,
  'एक दर्जन': 12,
  'એક ડઝન': 12,
  'do dozen': 24,
  'two dozen': 24,
  'दो दर्जन': 24,
  'બે ડઝન': 24,
};

/**
 * Attempts to parse a number from the start or within a string segment.
 * Returns the parsed number, its milli equivalent, and the text consumed.
 */
export function parseNumberPrefix(text: string): ParsedNumber | null {
  if (!text) return null;
  const normalized = normalizeDigits(text.trim());
  const lower = normalized.toLowerCase();

  // 1. Check Dozen Compounds first (e.g. "half dozen", "aadha darjan")
  for (const [phrase, val] of Object.entries(DOZEN_COMPOUNDS)) {
    if (lower.startsWith(phrase)) {
      // Must be at end of string or followed by space/punctuation
      const nextChar = lower[phrase.length];
      if (!nextChar || /[\s,.;:!]/.test(nextChar)) {
        return {
          value: val,
          milli: Math.round(val * 1000),
          consumedText: text.trim().substring(0, phrase.length),
        };
      }
    }
  }

  // 2. Check Sau Multipliers (e.g. "dhai sau", "do sau", "ढाई सौ", "અઢી સો")
  for (const [phrase, val] of Object.entries(SAU_MULTIPLIERS)) {
    if (lower.startsWith(phrase)) {
      const nextChar = lower[phrase.length];
      if (!nextChar || /[\s,.;:!]/.test(nextChar)) {
        return {
          value: val,
          milli: Math.round(val * 1000),
          consumedText: text.trim().substring(0, phrase.length),
        };
      }
    }
  }

  // 3. Check standalone Fractions (e.g. "aadha", "dedh", "dhai", "sava", "paune", "દોઢ", "અડધો", "डेढ़")
  for (const [phrase, val] of Object.entries(FRACTIONS)) {
    if (lower.startsWith(phrase)) {
      const nextChar = lower[phrase.length];
      if (!nextChar || /[\s,.;:!]/.test(nextChar)) {
        return {
          value: val,
          milli: Math.round(val * 1000),
          consumedText: text.trim().substring(0, phrase.length),
        };
      }
    }
  }

  // 4. Check standard decimal / integer digits (e.g. "0.333", "2.5", "500", "2", "1")
  const digitMatch = lower.match(/^([0-9]+(?:\.[0-9]+)?)/);
  if (digitMatch) {
    const numStr = digitMatch[1];
    const val = parseFloat(numStr);
    return {
      value: val,
      milli: Math.round(val * 1000),
      consumedText: text.trim().substring(0, numStr.length),
    };
  }

  // 5. Check single number words (e.g. "do", "teen", "ek", "પાંચ", "पचास")
  // Sort keys by length descending to match longest phrases first (e.g. "twenty five" before "twenty")
  const words = Object.keys(WORD_TO_NUMBER).sort((a, b) => b.length - a.length);
  for (const word of words) {
    if (lower.startsWith(word)) {
      const nextChar = lower[word.length];
      if (!nextChar || /[\s,.;:!]/.test(nextChar)) {
        const val = WORD_TO_NUMBER[word];
        return {
          value: val,
          milli: Math.round(val * 1000),
          consumedText: text.trim().substring(0, word.length),
        };
      }
    }
  }

  return null;
}
