import { describe, it, expect } from 'vitest';
import { normalizeDigits, parseNumberPrefix } from './numbers';

describe('Number Parser', () => {
  describe('normalizeDigits', () => {
    it('normalizes Devanagari digits to ASCII', () => {
      expect(normalizeDigits('१२३४५६७८९०')).toBe('1234567890');
      expect(normalizeDigits('५०० ग्राम')).toBe('500 ग्राम');
      expect(normalizeDigits('२.५')).toBe('2.5');
    });

    it('normalizes Gujarati digits to ASCII', () => {
      expect(normalizeDigits('૧૨૩૪૫૬૭૮૯૦')).toBe('1234567890');
      expect(normalizeDigits('૫૦૦ ગ્રામ')).toBe('500 ગ્રામ');
      expect(normalizeDigits('૨.૫')).toBe('2.5');
    });

    it('preserves ASCII digits and regular text', () => {
      expect(normalizeDigits('250 g')).toBe('250 g');
      expect(normalizeDigits('sugar 2 kg')).toBe('sugar 2 kg');
    });
  });

  describe('parseNumberPrefix - Digits and Decimals', () => {
    it('parses ASCII integers and decimals', () => {
      expect(parseNumberPrefix('2 kg')?.value).toBe(2);
      expect(parseNumberPrefix('2 kg')?.milli).toBe(2000);

      expect(parseNumberPrefix('0.5 l')?.value).toBe(0.5);
      expect(parseNumberPrefix('0.5 l')?.milli).toBe(500);

      expect(parseNumberPrefix('0.333 kg')?.value).toBe(0.333);
      expect(parseNumberPrefix('0.333 kg')?.milli).toBe(333);

      expect(parseNumberPrefix('500 gram')?.value).toBe(500);
      expect(parseNumberPrefix('500 gram')?.milli).toBe(500000);
    });

    it('parses Devanagari and Gujarati digits', () => {
      const dev = parseNumberPrefix('२ किलो');
      expect(dev?.value).toBe(2);
      expect(dev?.milli).toBe(2000);

      const guj = parseNumberPrefix('૫૦૦ ગ્રામ');
      expect(guj?.value).toBe(500);
    });
  });

  describe('parseNumberPrefix - Number Words 1 to 99', () => {
    it('parses English number words', () => {
      expect(parseNumberPrefix('one kg')?.value).toBe(1);
      expect(parseNumberPrefix('two packets')?.value).toBe(2);
      expect(parseNumberPrefix('ten pieces')?.value).toBe(10);
      expect(parseNumberPrefix('twenty packets')?.value).toBe(20);
    });

    it('parses Hindi words in Devanagari', () => {
      expect(parseNumberPrefix('एक किलो')?.value).toBe(1);
      expect(parseNumberPrefix('दो किलो')?.value).toBe(2);
      expect(parseNumberPrefix('तीन पैकेट')?.value).toBe(3);
      expect(parseNumberPrefix('पांच सौ ग्राम')?.value).toBe(500);
      expect(parseNumberPrefix('पचास किलो')?.value).toBe(50);
      expect(parseNumberPrefix('पचास')?.value).toBe(50);
      expect(parseNumberPrefix('निन्यानवे')?.value).toBe(99);
    });

    it('parses Gujarati words', () => {
      expect(parseNumberPrefix('એક કિલો')?.value).toBe(1);
      expect(parseNumberPrefix('બે કિલો')?.value).toBe(2);
      expect(parseNumberPrefix('ત્રણ પેકેટ')?.value).toBe(3);
      expect(parseNumberPrefix('ચાર')?.value).toBe(4);
      expect(parseNumberPrefix('પાંચ')?.value).toBe(5);
      expect(parseNumberPrefix('પચાસ')?.value).toBe(50);
      expect(parseNumberPrefix('નવ્વાણું')?.value).toBe(99);
    });

    it('parses Hinglish words', () => {
      expect(parseNumberPrefix('ek kilo')?.value).toBe(1);
      expect(parseNumberPrefix('do kilo')?.value).toBe(2);
      expect(parseNumberPrefix('teen packet')?.value).toBe(3);
      expect(parseNumberPrefix('chaar packet')?.value).toBe(4);
      expect(parseNumberPrefix('paanch packet')?.value).toBe(5);
      expect(parseNumberPrefix('pachas kilo')?.value).toBe(50);
    });
  });

  describe('parseNumberPrefix - Fractions and Kirana Expressions', () => {
    it('parses half (aadha / adha / અડધો / आधा = 0.5)', () => {
      expect(parseNumberPrefix('half kg')?.value).toBe(0.5);
      expect(parseNumberPrefix('half kg')?.milli).toBe(500);

      expect(parseNumberPrefix('aadha kilo')?.value).toBe(0.5);
      expect(parseNumberPrefix('adha kilo')?.value).toBe(0.5);
      expect(parseNumberPrefix('आधा किलो')?.value).toBe(0.5);
      expect(parseNumberPrefix('અડધો કિલો')?.value).toBe(0.5);
    });

    it('parses dedh (દોઢ / डेढ़ = 1.5)', () => {
      expect(parseNumberPrefix('dedh kilo')?.value).toBe(1.5);
      expect(parseNumberPrefix('dedh kilo')?.milli).toBe(1500);

      expect(parseNumberPrefix('डेढ़ किलो')?.value).toBe(1.5);
      expect(parseNumberPrefix('દોઢ કિલો')?.value).toBe(1.5);
    });

    it('parses dhai (અઢી / ढाई = 2.5)', () => {
      expect(parseNumberPrefix('dhai kilo')?.value).toBe(2.5);
      expect(parseNumberPrefix('dhai kilo')?.milli).toBe(2500);

      expect(parseNumberPrefix('ढाई किलो')?.value).toBe(2.5);
      expect(parseNumberPrefix('અઢી કિલો')?.value).toBe(2.5);
    });

    it('parses sava (1.25) and paune (0.75)', () => {
      expect(parseNumberPrefix('sava kilo')?.value).toBe(1.25);
      expect(parseNumberPrefix('sava kilo')?.milli).toBe(1250);
      expect(parseNumberPrefix('સવા કિલો')?.value).toBe(1.25);

      expect(parseNumberPrefix('paune kilo')?.value).toBe(0.75);
      expect(parseNumberPrefix('paune kilo')?.milli).toBe(750);
      expect(parseNumberPrefix('પોણા કિલો')?.value).toBe(0.75);
    });
  });

  describe('parseNumberPrefix - Sau Multipliers', () => {
    it('parses dhai sau = 250', () => {
      expect(parseNumberPrefix('dhai sau gram')?.value).toBe(250);
      expect(parseNumberPrefix('ढाई सौ ग्राम')?.value).toBe(250);
      expect(parseNumberPrefix('અઢી સો ગ્રામ')?.value).toBe(250);
    });

    it('parses do sau = 200 and dedh sau = 150', () => {
      expect(parseNumberPrefix('do sau gram')?.value).toBe(200);
      expect(parseNumberPrefix('दो सौ ग्राम')?.value).toBe(200);

      expect(parseNumberPrefix('dedh sau gram')?.value).toBe(150);
      expect(parseNumberPrefix('डेढ़ सौ ग्राम')?.value).toBe(150);
    });

    it('parses paanch sau = 500', () => {
      expect(parseNumberPrefix('paanch sau gram')?.value).toBe(500);
      expect(parseNumberPrefix('पांच सौ ग्राम')?.value).toBe(500);
    });
  });

  describe('parseNumberPrefix - Dozen Expressions', () => {
    it('parses half dozen = 6', () => {
      expect(parseNumberPrefix('half dozen eggs')?.value).toBe(6);
      expect(parseNumberPrefix('aadha darjan ande')?.value).toBe(6);
      expect(parseNumberPrefix('आधा दर्जन अंडे')?.value).toBe(6);
      expect(parseNumberPrefix('અડધો ડઝન ઈંડા')?.value).toBe(6);
    });

    it('parses one dozen = 12', () => {
      expect(parseNumberPrefix('one dozen eggs')?.value).toBe(12);
      expect(parseNumberPrefix('ek darjan')?.value).toBe(12);
      expect(parseNumberPrefix('एक दर्जन')?.value).toBe(12);
    });
  });
});
