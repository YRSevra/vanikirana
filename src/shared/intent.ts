/**
 * Voice Intent Parser for Kirana Store Operations.
 * Supports:
 * - ADD: "2 kilo aata", "2 kilo chini add karo", "ek packet maggi", "500 gram chawal"
 * - REMOVE: "2 kilo chini hata do", "maggi remove karo", "ek packet biscuit cancel karo", "chini nikal do"
 * - UPDATE: "aata 2 kilo nahi 3 kilo kar do", "chini ki quantity 2 kilo se 1 kilo kar do", "aata 3 kilo kar do"
 */

import { ParsedLine, Product, Unit } from './types';
import { parseOrder, matchProduct } from './parser';
import { parseNumberPrefix } from './numbers';
import { parseUnitPrefix } from './units';

export type IntentType = 'ADD' | 'REMOVE' | 'UPDATE';

export interface VoiceIntentResult {
  type: IntentType;
  rawText: string;
  // For ADD: parsed items to add
  addItems?: ParsedLine[];
  // For REMOVE: target product identifier/name, optional quantity
  removeTarget?: {
    productId?: string;
    productName: string;
    qtyMilli?: number;
    unit?: Unit;
  };
  // For UPDATE: target product and new quantity/unit
  updateTarget?: {
    productId?: string;
    productName: string;
    newQtyMilli: number;
    newUnit: Unit;
  };
  message?: string;
}

// Regex patterns for REMOVE
// Hindi/Hinglish: hata do, hatao, hata de, nikal do, nikalo, cancel karo, cancel kar do, remove karo, remove kar do, delete karo, delete kar do, mat lena, nahi chahiye
// Gujarati: kadhi nakho, kadho, rad karo, nathi joitu, dur karo
// English: remove, delete, cancel, drop
const REMOVE_PATTERNS = [
  /(.+?)\s+(?:hata\s*do|hatao|hata\s*de|nikal\s*do|nikalo|cancel\s*kar\s*do|cancel\s*karo|cancel|remove\s*kar\s*do|remove\s*karo|remove|delete\s*kar\s*do|delete\s*karo|delete|mat\s*lena|nahi\s*chahiye|nathi\s*joitu|kadhi\s*nakho|kadho|rad\s*karo|dur\s*karo)\s*$/i,
  /^(?:cancel|remove|delete|drop)\s+(.+)$/i,
  /^(?:hatao|nikalo|kadho)\s+(.+)$/i,
  /(.+?)\s+(?:kadhi\s*nakho|kadho|rad\s*karo|nathi\s*joitu)\s*$/i,
];

// Regex patterns for UPDATE / QUANTITY CHANGE
// 1. "Aata 2 kilo nahi 3 kilo kar do" / "aata 2 kg nahi 3 kg"
const UPDATE_NAHI_PATTERN = /(.+?)\s+(?:nahi|nahe|nae)\s+(.+?)\s*(?:kar\s*do|karo|karjo|kardo)?$/i;

// 2. "Chini ki quantity 2 kilo se 1 kilo kar do" / "chini 2 kilo se 1 kilo kar do"
const UPDATE_SE_PATTERN = /(.+?)\s+(?:ki\s*quantity\s*)?(?:se|\sto)\s+(.+?)\s*(?:kar\s*do|karo|karjo|kardo)$/i;

// 3. "[Product] [Qty] [Unit] kar do" (e.g. "aata 3 kilo kar do" or "maggi 2 packet kar do")
const UPDATE_KAR_DO_PATTERN = /^(.+?)\s+([0-9\u0966-\u096F\u0AE6-\u0AEF]+|\b(?:ek|do|teen|tin|char|chaar|paanch|chhe|saat|aath|nau|das|one|two|three|four|five|six|seven|eight|nine|ten|dedh|dhai|half|aadha|adha)\b)\s*([a-zA-Z\u0900-\u097F\u0A80-\u0AFF]+)?\s+(?:kar\s*do|karo|karjo|kardo)$/i;

// 4. "change [Product] to [Qty] [Unit]" / "update [Product] to [Qty] [Unit]"
const UPDATE_EN_PATTERN = /^(?:change|update|make)\s+(.+?)\s+to\s+(.+)$/i;

/**
 * Splits text into individual intent utterances / statements.
 */
export function splitUtterances(text: string): string[] {
  if (!text) return [];

  // First split by explicit line breaks or punctuation
  const lines = text
    .split(/(?:\r?\n|[।|;]+)/)
    .map((s) => s.trim())
    .filter(Boolean);

  const results: string[] = [];

  for (const line of lines) {
    // If the entire line is already an UPDATE statement (e.g. contains 'nahi' or 'kar do'), do NOT split it
    if (UPDATE_NAHI_PATTERN.test(line) || UPDATE_SE_PATTERN.test(line) || UPDATE_KAR_DO_PATTERN.test(line) || UPDATE_EN_PATTERN.test(line)) {
      results.push(line);
      continue;
    }

    const removeMatch = line.match(
      /(.+?)\s+((?:[a-zA-Z\u0900-\u097F\u0A80-\u0AFF\s]+?)\s+(?:hata\s*do|hatao|hata\s*de|nikal\s*do|nikalo|cancel\s*kar\s*do|cancel\s*karo|cancel|remove\s*kar\s*do|remove\s*karo|remove|delete\s*kar\s*do|delete\s*karo|delete|mat\s*lena|nahi\s*chahiye|nathi\s*joitu|kadhi\s*nakho|dur\s*karo))\s*$/i
    );

    if (removeMatch && removeMatch[1].trim() && removeMatch[2].trim()) {
      results.push(removeMatch[1].trim());
      results.push(removeMatch[2].trim());
    } else {
      results.push(line);
    }
  }

  return results;
}

/**
 * Detects whether an utterance is an ADD, REMOVE, or UPDATE command,
 * and extracts the relevant product targets and quantities.
 */
export function parseVoiceIntent(
  text: string,
  products: Product[],
  currentLines: ParsedLine[] = []
): VoiceIntentResult {
  const trimmed = text.trim();
  if (!trimmed) {
    return { type: 'ADD', rawText: '', addItems: [] };
  }

  // If text contains multiple separated statements (e.g. from multiline or combined transcript),
  // inspect if the final utterance is a REMOVE or UPDATE command
  const utterances = splitUtterances(trimmed);
  if (utterances.length > 1) {
    const lastStatement = utterances[utterances.length - 1];
    // Check if the last statement is a REMOVE or UPDATE command
    for (const pat of REMOVE_PATTERNS) {
      if (pat.test(lastStatement)) {
        return parseVoiceIntent(lastStatement, products, currentLines);
      }
    }
    if (
      UPDATE_NAHI_PATTERN.test(lastStatement) ||
      UPDATE_SE_PATTERN.test(lastStatement) ||
      UPDATE_KAR_DO_PATTERN.test(lastStatement) ||
      UPDATE_EN_PATTERN.test(lastStatement)
    ) {
      return parseVoiceIntent(lastStatement, products, currentLines);
    }
  }

  // 1. CHECK FOR REMOVE INTENT
  for (const pat of REMOVE_PATTERNS) {
    const match = trimmed.match(pat);
    if (match) {
      const targetPhrase = match[1].trim();

      // Check if target phrase matches a product in catalog directly
      const directMatch = matchProduct(targetPhrase, products);
      if (directMatch.product) {
        return {
          type: 'REMOVE',
          rawText: trimmed,
          removeTarget: {
            productId: directMatch.product.id,
            productName: directMatch.product.name,
          },
        };
      }

      // Check if target phrase has quantity prefix (e.g. "2 kilo chini" or just "chini")
      const parsedTarget = parseOrder(targetPhrase, products);
      if (parsedTarget.length > 0 && parsedTarget[0].productId) {
        const item = parsedTarget[0];
        const prod = products.find((p) => p.id === item.productId);
        return {
          type: 'REMOVE',
          rawText: trimmed,
          removeTarget: {
            productId: item.productId || undefined,
            productName: prod ? prod.name : targetPhrase,
            qtyMilli: item.qtyMilli,
            unit: item.unit,
          },
        };
      }

      return {
        type: 'REMOVE',
        rawText: trimmed,
        removeTarget: {
          productId: undefined,
          productName: targetPhrase,
        },
      };
    }
  }

  // 2. CHECK FOR UPDATE INTENT ("... nahi ... kar do")
  const nahiMatch = trimmed.match(UPDATE_NAHI_PATTERN);
  if (nahiMatch) {
    const beforeNahi = nahiMatch[1].trim(); // e.g. "Aata 2 kilo" or "aata"
    const afterNahi = nahiMatch[2].trim(); // e.g. "3 kilo"

    // Identify product from beforeNahi
    const targetParsed = parseOrder(beforeNahi, products);
    const targetProduct = targetParsed.length > 0 && targetParsed[0].productId
      ? products.find((p) => p.id === targetParsed[0].productId)
      : matchProduct(beforeNahi, products).product;

    // Parse new quantity and unit from afterNahi
    const newQtyParsed = parseOrder(
      targetProduct ? `${afterNahi} ${targetProduct.name}` : afterNahi,
      products
    );

    if (newQtyParsed.length > 0) {
      const item = newQtyParsed[0];
      return {
        type: 'UPDATE',
        rawText: trimmed,
        updateTarget: {
          productId: targetProduct ? targetProduct.id : undefined,
          productName: targetProduct ? targetProduct.name : beforeNahi,
          newQtyMilli: item.qtyMilli,
          newUnit: item.unit,
        },
      };
    }
  }

  // CHECK FOR UPDATE INTENT ("... se ... kar do")
  const seMatch = trimmed.match(UPDATE_SE_PATTERN);
  if (seMatch) {
    const beforeSe = seMatch[1].trim(); // e.g. "Chini ki quantity 2 kilo" or "chini"
    const afterSe = seMatch[2].trim(); // e.g. "1 kilo"

    const targetParsed = parseOrder(beforeSe, products);
    const targetProduct = targetParsed.length > 0 && targetParsed[0].productId
      ? products.find((p) => p.id === targetParsed[0].productId)
      : matchProduct(beforeSe, products).product;

    const newQtyParsed = parseOrder(
      targetProduct ? `${afterSe} ${targetProduct.name}` : afterSe,
      products
    );

    if (newQtyParsed.length > 0) {
      const item = newQtyParsed[0];
      return {
        type: 'UPDATE',
        rawText: trimmed,
        updateTarget: {
          productId: targetProduct ? targetProduct.id : undefined,
          productName: targetProduct ? targetProduct.name : beforeSe,
          newQtyMilli: item.qtyMilli,
          newUnit: item.unit,
        },
      };
    }
  }

  // CHECK FOR UPDATE INTENT ("change [Product] to [Qty] [Unit]")
  const enMatch = trimmed.match(UPDATE_EN_PATTERN);
  if (enMatch) {
    const prodName = enMatch[1].trim();
    const qtyPhrase = enMatch[2].trim();

    const targetProduct = matchProduct(prodName, products).product;
    const newQtyParsed = parseOrder(
      targetProduct ? `${qtyPhrase} ${targetProduct.name}` : qtyPhrase,
      products
    );

    if (newQtyParsed.length > 0) {
      const item = newQtyParsed[0];
      return {
        type: 'UPDATE',
        rawText: trimmed,
        updateTarget: {
          productId: targetProduct ? targetProduct.id : undefined,
          productName: targetProduct ? targetProduct.name : prodName,
          newQtyMilli: item.qtyMilli,
          newUnit: item.unit,
        },
      };
    }
  }

  // CHECK FOR UPDATE INTENT ("[Product] [Qty] [Unit] kar do")
  const karDoMatch = trimmed.match(UPDATE_KAR_DO_PATTERN);
  if (karDoMatch) {
    const prodName = karDoMatch[1].trim();
    const numToken = karDoMatch[2].trim();
    const unitToken = (karDoMatch[3] || '').trim();

    const targetProduct = matchProduct(prodName, products).product;
    if (targetProduct) {
      const parsedNum = parseNumberPrefix(numToken);
      const parsedUnit = unitToken ? parseUnitPrefix(unitToken) : null;
      const unit = parsedUnit ? parsedUnit.unit : targetProduct.baseUnit;
      const qtyMilli = parsedNum ? parsedNum.milli : 1000;

      return {
        type: 'UPDATE',
        rawText: trimmed,
        updateTarget: {
          productId: targetProduct.id,
          productName: targetProduct.name,
          newQtyMilli: qtyMilli,
          newUnit: unit,
        },
      };
    }
  }

  // 3. DEFAULT: ADD INTENT
  // Strip optional trailing "add karo" / "add"
  const cleanAddText = trimmed.replace(/\s+(?:add\s*karo|add|jodo|jodi\s*lo)\s*$/i, '');
  const addItems = parseOrder(cleanAddText, products);

  return {
    type: 'ADD',
    rawText: trimmed,
    addItems,
  };
}
