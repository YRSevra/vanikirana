import { Unit, BaseUnit, Product } from './types';

interface UnitSynonym {
  unit: Unit;
  pattern: RegExp;
  rawWords: string[];
}

// Notice: Do NOT use \b because JavaScript RegExp \b does not work on non-ASCII Indic scripts (Devanagari, Gujarati).
// Instead, use lookahead for end-of-string or whitespace/punctuation: (?=$|[\s,.;:!+])
const BOUNDARY = '(?=$|[\\s,.;:!+])';

const UNIT_SYNONYMS: UnitSynonym[] = [
  {
    unit: 'kg',
    pattern: new RegExp(`^(kg|kilo|kilos|kilogram|kilograms|किलो|किलोग्राम|કિલો|કિલોગ્રામ|કીલો)${BOUNDARY}`, 'i'),
    rawWords: ['kg', 'kilo', 'kilos', 'kilogram', 'kilograms', 'किलो', 'किलोग्राम', 'કિલો', 'કિલોગ્રામ', 'કીલો'],
  },
  {
    unit: 'g',
    pattern: new RegExp(`^(g|gm|gms|gram|grams|ग्राम|ગ્રા|ગ્રામ)${BOUNDARY}`, 'i'),
    rawWords: ['g', 'gm', 'gms', 'gram', 'grams', 'ग्राम', 'ગ્રા', 'ગ્રામ'],
  },
  {
    unit: 'l',
    pattern: new RegExp(`^(l|ltr|ltrs|liter|liters|litre|litres|लीटर|લીટર|લિટર)${BOUNDARY}`, 'i'),
    rawWords: ['l', 'ltr', 'ltrs', 'liter', 'liters', 'litre', 'litres', 'लीटर', 'લીટર', 'લિટર'],
  },
  {
    unit: 'ml',
    pattern: new RegExp(`^(ml|milli|millilitre|millilitres|milliliter|milliliters|मिली|मिलीलीटर|મિલી|મિલીલીટર)${BOUNDARY}`, 'i'),
    rawWords: ['ml', 'milli', 'millilitre', 'millilitres', 'milliliter', 'milliliters', 'मिली', 'मिलीलीटर', 'મિલી', 'મિલીલીટર'],
  },
  {
    unit: 'dozen',
    pattern: new RegExp(`^(dozen|dozens|darjan|dzn|दर्जन|ડઝન)${BOUNDARY}`, 'i'),
    rawWords: ['dozen', 'dozens', 'darjan', 'dzn', 'दर्जन', 'ડઝન'],
  },
  {
    unit: 'packet',
    pattern: new RegExp(`^(packet|packets|pack|packs|pkt|pkts|पैकेट|पैकेट्स|પેકેટ|પડીકું)${BOUNDARY}`, 'i'),
    rawWords: ['packet', 'packets', 'pack', 'packs', 'pkt', 'pkts', 'पैकेट', 'पैकेट्स', 'પેકેટ', 'પડીકું'],
  },
  {
    unit: 'pcs',
    pattern: new RegExp(`^(pcs|pc|piece|pieces|nos|items|item|नग|નંગ|દાણા)${BOUNDARY}`, 'i'),
    rawWords: ['pcs', 'pc', 'piece', 'pieces', 'nos', 'items', 'item', 'नग', 'નંગ', 'દાણા'],
  },
];

/**
 * Parses a unit from the start of a text phrase.
 */
export function parseUnitPrefix(text: string): { unit: Unit; consumedText: string } | null {
  if (!text) return null;
  const trimmed = text.trim();

  for (const syn of UNIT_SYNONYMS) {
    const match = trimmed.match(syn.pattern);
    if (match) {
      return {
        unit: syn.unit,
        consumedText: match[0],
      };
    }
  }

  return null;
}

export interface UnitConversionResult {
  qtyMilli: number;
  unit: Unit;
  converted: boolean;
  densityUsed: boolean;
  needsReview: boolean;
  reason?: string;
  error?: string;
}

/**
 * Converts a quantity from one unit to the product's base unit.
 *
 * Rules:
 * - g to kg: 500 g = 0.5 kg (500 milli-kg)
 * - ml to l: 1000 ml = 1 l (1000 milli-l)
 * - dozen to pcs: 1 dozen = 12 pcs, 0.5 dozen = 6 pcs (6000 milli-pcs)
 * - l to kg: only allowed if density is defined. E.g. density 0.91 kg/L.
 *   Flagged for review because volume-to-mass conversion requires verification.
 */
export function convertToBaseUnit(
  qtyMilli: number,
  fromUnit: Unit,
  product: Product
): UnitConversionResult {
  const targetUnit = product.baseUnit;

  // Exact same unit
  if (fromUnit === targetUnit) {
    return {
      qtyMilli,
      unit: targetUnit,
      converted: false,
      densityUsed: false,
      needsReview: false,
    };
  }

  // Weight conversion: g -> kg
  if (fromUnit === 'g' && targetUnit === 'kg') {
    return {
      qtyMilli, // 500 g is 0.5 kg = 500 milli-kg
      unit: 'kg',
      converted: true,
      densityUsed: false,
      needsReview: false,
      reason: `Converted ${qtyMilli / 1000} g to ${qtyMilli / 1000} kg`,
    };
  }

  // Volume conversion: ml -> l
  if (fromUnit === 'ml' && targetUnit === 'l') {
    return {
      qtyMilli,
      unit: 'l',
      converted: true,
      densityUsed: false,
      needsReview: false,
      reason: `Converted ${qtyMilli / 1000} ml to ${qtyMilli / 1000} l`,
    };
  }

  // Dozen to pcs: 1 dozen = 12 pcs
  if (fromUnit === 'dozen' && (targetUnit === 'pcs' || targetUnit === 'packet')) {
    const pcsMilli = Math.round(qtyMilli * 12);
    return {
      qtyMilli: pcsMilli,
      unit: targetUnit,
      converted: true,
      densityUsed: false,
      needsReview: false,
      reason: `Converted ${qtyMilli / 1000} dozen to ${pcsMilli / 1000} ${targetUnit}`,
    };
  }

  // Liquid to mass conversion: l -> kg (or ml -> kg) via density
  if ((fromUnit === 'l' || fromUnit === 'ml') && targetUnit === 'kg') {
    if (!product.densityKgPerL) {
      return {
        qtyMilli,
        unit: fromUnit,
        converted: false,
        densityUsed: false,
        needsReview: true,
        error: `Cannot convert volume (${fromUnit}) to weight (${targetUnit}): product ${product.name} has no density defined`,
      };
    }

    const liters = fromUnit === 'l' ? qtyMilli / 1000 : qtyMilli / 1000000;
    const kg = liters * product.densityKgPerL;
    const kgMilli = Math.round(kg * 1000);

    return {
      qtyMilli: kgMilli,
      unit: 'kg',
      converted: true,
      densityUsed: true,
      needsReview: true, // Flagged for review per spec
      reason: `Converted ${liters} l to ${(kgMilli / 1000).toFixed(2)} kg using density ${product.densityKgPerL} kg/L`,
    };
  }

  // Mass to liquid conversion: kg -> l via density
  if (fromUnit === 'kg' && targetUnit === 'l') {
    if (!product.densityKgPerL) {
      return {
        qtyMilli,
        unit: fromUnit,
        converted: false,
        densityUsed: false,
        needsReview: true,
        error: `Cannot convert weight (${fromUnit}) to volume (${targetUnit}): product ${product.name} has no density defined`,
      };
    }
    const kg = qtyMilli / 1000;
    const liters = kg / product.densityKgPerL;
    const lMilli = Math.round(liters * 1000);
    return {
      qtyMilli: lMilli,
      unit: 'l',
      converted: true,
      densityUsed: true,
      needsReview: true,
      reason: `Converted ${kg} kg to ${(lMilli / 1000).toFixed(2)} l using density ${product.densityKgPerL} kg/L`,
    };
  }

  // Packet / Pcs compatibility
  if ((fromUnit === 'packet' && targetUnit === 'pcs') || (fromUnit === 'pcs' && targetUnit === 'packet')) {
    if (product.allowedUnits.includes(fromUnit)) {
      return {
        qtyMilli,
        unit: fromUnit,
        converted: false,
        densityUsed: false,
        needsReview: false,
      };
    }
  }

  // Incompatible unit
  return {
    qtyMilli,
    unit: fromUnit,
    converted: false,
    densityUsed: false,
    needsReview: true,
    error: `Incompatible unit: '${fromUnit}' is not allowed for product '${product.name}' (allowed: ${product.allowedUnits.join(', ')})`,
  };
}

export interface NormalizedProductQuantity {
  baseQtyMilli: number;
  baseUnit: BaseUnit;
  error?: string;
}

/**
 * Validates allowed units and normalizes any quantity and unit into the product's base unit and milli-units.
 * Strictly verifies density for volume <-> mass conversions.
 */
export function normalizeProductQuantity(
  qtyMilli: number,
  unit: Unit,
  product: Product
): NormalizedProductQuantity {
  if (!product.allowedUnits.includes(unit)) {
    return {
      baseQtyMilli: qtyMilli,
      baseUnit: product.baseUnit,
      error: `Incompatible unit: '${unit}' is not allowed for product '${product.name}' (allowed: ${product.allowedUnits.join(', ')})`,
    };
  }

  const res = convertToBaseUnit(qtyMilli, unit, product);
  if (res.error) {
    return {
      baseQtyMilli: qtyMilli,
      baseUnit: product.baseUnit,
      error: res.error,
    };
  }

  return {
    baseQtyMilli: res.qtyMilli,
    baseUnit: res.unit as BaseUnit,
  };
}
