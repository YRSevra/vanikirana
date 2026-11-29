import { ParsedLine, Product, Unit, LineStatus } from './types';
import { normalizeDigits, parseNumberPrefix } from './numbers';
import { parseUnitPrefix, convertToBaseUnit } from './units';
import { GENERIC_AMBIGUITIES } from './products';

/**
 * Standard Levenshtein distance calculation
 */
export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));

  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1, // deletion
        dp[i][j - 1] + 1, // insertion
        dp[i - 1][j - 1] + cost // substitution
      );
    }
  }

  return dp[m][n];
}

/**
 * Normalizes text for segmentation and matching.
 * Converts digits, removes emojis, standardizes punctuation.
 */
export function normalizeText(text: string): string {
  if (!text) return '';
  return normalizeDigits(text.normalize('NFC'))
    .replace(/[\p{Extended_Pictographic}\uFE0F]/gu, ' ') // Safely remove emojis
    .replace(/[।|!?;]/g, ',') // Replace Indic danda and punctuation with comma
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Splits order text into individual item segments.
 * Supports:
 * - Explicit delimiters: commas, +, aur, और, અને, ane, and, tatha, tathaa, phir, plus
 * - Boundary-aware splitting: identifies item boundaries when multiple products are spoken
 *   sequentially without commas (e.g. "2 kilo aata 2 kilo chini 1 packet Maggi 1 litre milk aur 2 kilo chawal")
 */
export function splitOrderSegments(text: string): string[] {
  if (!text) return [];
  const normalized = normalizeText(text);
  if (!normalized) return [];

  // 1. Strip leading polite / conversational command prefixes (e.g. "please add", "add", "mujhe de do")
  const cleaned = normalized.replace(
    /^(?:please\s+)?(?:add|give\s+me|take|put|mujhe|hume|de\s+do|aapo)\s+/i,
    ''
  );

  // 2. Initial split by explicit conjunctions, commas, or plus signs
  const explicitPattern =
    /(?:,|\+|\b(?:aur|ane|and|tatha|phir|plus)\b|(?:\s*(?:और|અને|તથા|तथा|फिर)\s*))/i;

  const initialSegments = cleaned
    .split(explicitPattern)
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && !/^[\s,.;:!+]+$/.test(s));

  // 3. For each segment, check if it contains multiple product boundaries
  // (e.g. "2 kilo aata 2 kilo chini 1 packet Maggi 1 litre milk")
  const finalSegments: string[] = [];

  for (const segment of initialSegments) {
    const words = segment.split(/\s+/).filter(Boolean);
    if (words.length <= 1) {
      finalSegments.push(segment);
      continue;
    }

    const cutIndices: number[] = [];
    let i = 0;

    while (i < words.length) {
      const sub = words.slice(i).join(' ');
      const num = parseNumberPrefix(sub);

      if (num) {
        const numWordsCount = num.consumedText.trim().split(/\s+/).length;

        if (i === 0) {
          cutIndices.push(0);
        } else {
          // Check if followed by unit or product tokens
          const afterNum = sub.substring(num.consumedText.length).trim();
          const unit = parseUnitPrefix(afterNum);

          if (unit) {
            cutIndices.push(i);
          } else {
            const nextWord = words.slice(i + numWordsCount).join(' ');
            if (nextWord.length > 0) {
              cutIndices.push(i);
            }
          }
        }
        i += numWordsCount;
      } else {
        i++;
      }
    }

    if (cutIndices.length <= 1) {
      finalSegments.push(segment);
    } else {
      for (let k = 0; k < cutIndices.length; k++) {
        const start = cutIndices[k];
        const end = k + 1 < cutIndices.length ? cutIndices[k + 1] : words.length;
        const slice = words.slice(start, end).join(' ').trim();
        if (slice) {
          finalSegments.push(slice);
        }
      }
    }
  }

  return finalSegments;
}

interface MatchResult {
  product: Product | null;
  candidates: string[];
  status: LineStatus;
  reason?: string;
}

/**
 * Matches a product phrase against the product catalog using:
 * 1. Generic Ambiguity detection (e.g. "tel", "biscuit")
 * 2. Exact alias match
 * 3. Token overlap match
 * 4. Conservative Levenshtein fuzzy match
 */
export function matchProduct(phrase: string, products: Product[]): MatchResult {
  const cleaned = phrase
    .toLowerCase()
    .replace(/[^\w\s\u0900-\u097F\u0A80-\u0AFF]/g, '')
    .trim();

  if (!cleaned) {
    return {
      product: null,
      candidates: [],
      status: 'unknown',
      reason: 'Empty product phrase',
    };
  }

  // 1. Check Generic Ambiguity (must NEVER be guessed)
  if (GENERIC_AMBIGUITIES[cleaned]) {
    const candidateIds = GENERIC_AMBIGUITIES[cleaned];
    return {
      product: null,
      candidates: candidateIds,
      status: 'ambiguous',
      reason: `Generic product name '${cleaned}' matches multiple items`,
    };
  }

  // 2. Exact Alias Matching
  for (const p of products) {
    for (const alias of p.aliases) {
      const aliasClean = alias.toLowerCase().trim();
      if (cleaned === aliasClean) {
        return {
          product: p,
          candidates: [p.id],
          status: 'matched',
        };
      }
    }
  }

  // 3. Token Overlap Matching
  const queryTokens = cleaned.split(/\s+/).filter(Boolean);
  const tokenMatches: { product: Product; matchedTokens: number; totalTokens: number }[] = [];

  for (const p of products) {
    for (const alias of p.aliases) {
      const aliasTokens = alias.toLowerCase().split(/\s+/).filter(Boolean);
      // Check if all alias tokens exist in queryTokens (e.g. query "britannia biscuit" has both)
      const allFound = aliasTokens.every((t) => queryTokens.includes(t));
      if (allFound && aliasTokens.length > 0) {
        tokenMatches.push({
          product: p,
          matchedTokens: aliasTokens.length,
          totalTokens: queryTokens.length,
        });
      }
    }
  }

  if (tokenMatches.length === 1) {
    return {
      product: tokenMatches[0].product,
      candidates: [tokenMatches[0].product.id],
      status: 'matched',
    };
  } else if (tokenMatches.length > 1) {
    // Sort by most specific (highest matched tokens)
    tokenMatches.sort((a, b) => b.matchedTokens - a.matchedTokens);
    if (tokenMatches[0].matchedTokens > tokenMatches[1].matchedTokens) {
      return {
        product: tokenMatches[0].product,
        candidates: [tokenMatches[0].product.id],
        status: 'matched',
      };
    }
    // Ambiguous between multiple token matches
    const candidateIds = Array.from(new Set(tokenMatches.map((m) => m.product.id)));
    return {
      product: null,
      candidates: candidateIds,
      status: 'ambiguous',
      reason: `Multiple products match query '${cleaned}'`,
    };
  }

  // 4. Conservative Levenshtein Fuzzy Matching
  // Avoid false matches for short words
  if (cleaned.length < 4) {
    return {
      product: null,
      candidates: [],
      status: 'unknown',
      reason: `Unknown product '${cleaned}'`,
    };
  }

  const maxDist = cleaned.length <= 6 ? 1 : 2;
  const fuzzyMatches: { product: Product; dist: number }[] = [];

  for (const p of products) {
    for (const alias of p.aliases) {
      const aliasClean = alias.toLowerCase().trim();
      // Only compare if length is comparable
      if (Math.abs(aliasClean.length - cleaned.length) <= maxDist) {
        const dist = levenshteinDistance(cleaned, aliasClean);
        if (dist <= maxDist) {
          fuzzyMatches.push({ product: p, dist });
        }
      }
    }
  }

  if (fuzzyMatches.length > 0) {
    fuzzyMatches.sort((a, b) => a.dist - b.dist);
    const bestDist = fuzzyMatches[0].dist;
    const bestMatches = fuzzyMatches.filter((m) => m.dist === bestDist);
    const uniqueProductIds = Array.from(new Set(bestMatches.map((m) => m.product.id)));

    if (uniqueProductIds.length === 1) {
      const matchedProd = bestMatches[0].product;
      return {
        product: matchedProd,
        candidates: [matchedProd.id],
        status: 'matched',
        reason: `Fuzzy matched with distance ${bestDist}`,
      };
    } else {
      return {
        product: null,
        candidates: uniqueProductIds,
        status: 'ambiguous',
        reason: `Fuzzy search found multiple ambiguous candidates`,
      };
    }
  }

  return {
    product: null,
    candidates: [],
    status: 'unknown',
    reason: `Product '${cleaned}' not in inventory`,
  };
}

/**
 * Extracts quantity, unit, and product name phrase from a segment.
 */
function extractQuantityUnitAndProduct(segment: string): {
  rawQty: number | null;
  rawUnit: Unit | null;
  productPhrase: string;
  qtyMissing: boolean;
} {
  const trimmed = segment.trim();

  // Pattern 1: Starts with quantity [Number] [Unit] [Product]
  const numPrefix = parseNumberPrefix(trimmed);
  if (numPrefix) {
    const afterNum = trimmed.substring(numPrefix.consumedText.length).trim();
    const unitPrefix = parseUnitPrefix(afterNum);

    if (unitPrefix) {
      const productPhrase = afterNum.substring(unitPrefix.consumedText.length).trim();
      return {
        rawQty: numPrefix.value,
        rawUnit: unitPrefix.unit,
        productPhrase,
        qtyMissing: false,
      };
    } else {
      // Quantity found, no unit right after (e.g. "teen maggi", "half dozen eggs")
      return {
        rawQty: numPrefix.value,
        rawUnit: null,
        productPhrase: afterNum,
        qtyMissing: false,
      };
    }
  }

  // Pattern 2: Starts with product phrase, quantity at end (e.g. "aata 2 kilo" or "maggi 1 packet")
  // Note: if the quantity is preceded by auxiliary command words like "hata", "kar", "kar do",
  // do NOT treat "do" as a quantity (e.g. "chini hata do" must not treat "do" as 2).
  const tokens = trimmed.split(/\s+/);
  for (let i = 0; i < tokens.length; i++) {
    const subStr = tokens.slice(i).join(' ');
    const num = parseNumberPrefix(subStr);
    if (num && i > 0) {
      const prevWord = tokens[i - 1].toLowerCase();
      // Guard against Hindi verbal auxiliaries "hata do", "kar do", "de do", "rakh do"
      if (['hata', 'kar', 'de', 'rakh', 'diyo'].includes(prevWord) && num.consumedText.toLowerCase() === 'do') {
        continue;
      }

      const prodPhrase = tokens.slice(0, i).join(' ');
      const afterNum = subStr.substring(num.consumedText.length).trim();
      const unit = parseUnitPrefix(afterNum);
      return {
        rawQty: num.value,
        rawUnit: unit ? unit.unit : null,
        productPhrase: prodPhrase,
        qtyMissing: false,
      };
    }
  }

  // Pattern 3: No quantity found (e.g. "biscuit")
  return {
    rawQty: 1,
    rawUnit: null,
    productPhrase: trimmed,
    qtyMissing: true,
  };
}

/**
 * Main parser entry point:
 * `parseOrder(text, products): ParsedLine[]`
 */
export function parseOrder(text: string, products: Product[]): ParsedLine[] {
  if (!text || typeof text !== 'string') {
    return [];
  }

  const segments = splitOrderSegments(text);
  if (segments.length === 0) {
    return [];
  }

  const parsedLines: ParsedLine[] = [];

  for (const seg of segments) {
    const { rawQty, rawUnit, productPhrase, qtyMissing } = extractQuantityUnitAndProduct(seg);

    // Match product against catalog
    const match = matchProduct(productPhrase, products);

    const defaultUnit: Unit = match.product ? match.product.baseUnit : 'pcs';
    const effectiveUnit: Unit = rawUnit || defaultUnit;
    let qty = rawQty ?? 1;

    let lineUnit = effectiveUnit;
    let qtyMilli = Math.round(qty * 1000);

    let status: LineStatus = match.status;
    let reason = match.reason;
    let originalUnit: Unit | undefined = undefined;
    let originalQtyMilli: number | undefined = undefined;

    // If product was matched, validate unit and conversions
    if (match.product) {
      const prod = match.product;

      // Handle unit conversion to base unit if needed
      if (rawUnit && rawUnit !== prod.baseUnit) {
        // e.g. 500 g -> 0.5 kg (500 milli-kg)
        if (rawUnit === 'g' && prod.baseUnit === 'kg') {
          originalUnit = 'g';
          originalQtyMilli = Math.round(qty * 1000);
          // 500 g is 0.5 kg = 500 milli-kg
          qtyMilli = Math.round(qty);
          lineUnit = 'kg';
        } else if (rawUnit === 'ml' && prod.baseUnit === 'l') {
          originalUnit = 'ml';
          originalQtyMilli = Math.round(qty * 1000);
          qtyMilli = Math.round(qty);
          lineUnit = 'l';
        } else {
          const conv = convertToBaseUnit(qtyMilli, rawUnit, prod);
          if (conv.error) {
            status = 'needs_review';
            reason = conv.error;
          } else {
            originalUnit = rawUnit;
            originalQtyMilli = qtyMilli;
            qtyMilli = conv.qtyMilli;
            lineUnit = conv.unit;
            if (conv.needsReview) {
              status = 'needs_review';
              reason = conv.reason;
            }
          }
        }
      } else if (!rawUnit) {
        // Default unit used
        lineUnit = prod.baseUnit;
      }

      // Check allowed units
      if (rawUnit && !prod.allowedUnits.includes(rawUnit) && status !== 'needs_review') {
        status = 'needs_review';
        reason = `Incompatible unit '${rawUnit}' for product '${prod.name}'`;
      }

      // Sanity checks:
      // 1. More than 25 kg or litres per line requires review
      if ((lineUnit === 'kg' || lineUnit === 'l') && qtyMilli > 25000) {
        status = 'needs_review';
        reason = `Suspiciously large quantity (${qtyMilli / 1000} ${lineUnit}) requires review`;
      }

      // 2. More than 100 pieces requires review
      if ((lineUnit === 'pcs' || lineUnit === 'packet') && qtyMilli > 100000) {
        status = 'needs_review';
        reason = `Suspiciously large quantity (${qtyMilli / 1000} ${lineUnit}) requires review`;
      }
    }

    // If quantity was missing, flag for review (unless already ambiguous or unknown)
    if (qtyMissing && status === 'matched') {
      status = 'needs_review';
      reason = 'Quantity was missing, defaulted to 1';
    }

    parsedLines.push({
      rawText: seg,
      productId: match.product ? match.product.id : null,
      candidates: match.candidates,
      qtyMilli,
      unit: lineUnit,
      status,
      reason,
      originalUnit,
      originalQtyMilli,
    });
  }

  return parsedLines;
}
