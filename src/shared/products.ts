import { Product } from './types';

export const SEED_PRODUCTS: Product[] = [
  {
    id: 'p-aata',
    name: 'Aata',
    aliases: [
      'aata', 'atta', 'gehu ka aata', 'wheat flour', 'flour',
      'आटा', 'गेहूं का आटा', 'लोट', 'ઘઉંનો લોટ', 'આટો'
    ],
    baseUnit: 'kg',
    pricePaise: 4200, // ₹42/kg
    allowedUnits: ['kg', 'g'],
  },
  {
    id: 'p-britannia-biscuit',
    name: 'Britannia Biscuit',
    aliases: [
      'britannia biscuit', 'britannia', 'britania biscuit', 'britannia biscuits',
      'ब्रिटानिया बिस्कुट', 'ब्रिटानिया बिस्किट', 'ब्रिटानिया',
      'બ્રિટાનિયા બિસ્કિટ', 'બ્રિટાનિયા'
    ],
    baseUnit: 'packet',
    pricePaise: 2000, // ₹20/packet
    allowedUnits: ['packet', 'pcs'],
  },
  {
    id: 'p-parle-g',
    name: 'Parle-G',
    aliases: [
      'parle g', 'parle-g', 'parle ji', 'parleg', 'parle biscuit',
      'पारले जी', 'पारले-जी', 'पारले बिस्कुट', 'पारले',
      'પારલે જી', 'પારલે-જી', 'પારલે બિસ્કિટ', 'પારલે'
    ],
    baseUnit: 'packet',
    pricePaise: 1000, // ₹10/packet
    allowedUnits: ['packet', 'pcs'],
  },
  {
    id: 'p-refined-oil',
    name: 'Refined Oil',
    aliases: [
      'refined oil', 'refined tel', 'refined', 'rifaind tel', 'vegetable oil',
      'रिफाइंड तेल', 'रिफाइंड', 'रिफाइन्ड तेल',
      'રીફાઈન્ડ તેલ', 'રીફાઇન્ડ તેલ', 'રીફાઈન્ડ'
    ],
    baseUnit: 'kg',
    pricePaise: 16000, // ₹160/kg
    allowedUnits: ['kg', 'g', 'l', 'ml'],
    densityKgPerL: 0.91,
  },
  {
    id: 'p-groundnut-oil',
    name: 'Groundnut Oil',
    aliases: [
      'groundnut oil', 'sing tel', 'seeng tel', 'sing oil', 'mungfali tel',
      'moongfali tel', 'peanut oil',
      'मूंगफली का तेल', 'मूंगफली तेल', 'सिंग तेल',
      'સીંગતેલ', 'સીંગ તેલ', 'મગફળી તેલ'
    ],
    baseUnit: 'kg',
    pricePaise: 19000, // ₹190/kg
    allowedUnits: ['kg', 'g', 'l', 'ml'],
    densityKgPerL: 0.91,
  },
  {
    id: 'p-mustard-oil',
    name: 'Mustard Oil',
    aliases: [
      'mustard oil', 'sarson tel', 'sarson ka tel', 'rai tel',
      'सरसों का तेल', 'सरसों तेल', 'राई का तेल',
      'રાઈનું તેલ', 'રાઇ તેલ', 'સરસવ તેલ'
    ],
    baseUnit: 'kg',
    pricePaise: 17500, // ₹175/kg
    allowedUnits: ['kg', 'g', 'l', 'ml'],
    densityKgPerL: 0.91,
  },
  {
    id: 'p-sugar',
    name: 'Sugar',
    aliases: [
      'sugar', 'chini', 'cheeni', 'khand', 'shakkar', 'sakkar',
      'चीनी', 'खांड', 'शक्कर',
      'ખાંડ', 'સાકર'
    ],
    baseUnit: 'kg',
    pricePaise: 4500, // ₹45/kg
    allowedUnits: ['kg', 'g'],
  },
  {
    id: 'p-chai-patti',
    name: 'Chai Patti',
    aliases: [
      'chai patti', 'chaipatti', 'chai', 'tea', 'tea powder', 'chaha patti',
      'चाय पत्ती', 'चायपत्ती', 'चाय',
      'ચા પત્તી', 'ચા'
    ],
    baseUnit: 'kg',
    pricePaise: 40000, // ₹400/kg
    allowedUnits: ['kg', 'g'],
  },
  {
    id: 'p-rice',
    name: 'Rice',
    aliases: [
      'rice', 'chawal', 'basmati', 'basmati rice', 'chokha', 'chaval',
      'चावल', 'बासमती', 'बासमती चावल',
      'ચોખા', 'બાસમતી ચોખા'
    ],
    baseUnit: 'kg',
    pricePaise: 6000, // ₹60/kg
    allowedUnits: ['kg', 'g'],
  },
  {
    id: 'p-maggi',
    name: 'Maggi',
    aliases: [
      'maggi', 'maggie', 'noodles', 'maggi noodles',
      'मैगी', 'मैग्गी', 'नूडल्स',
      'મેગી', 'મેગ્ગી'
    ],
    baseUnit: 'packet',
    pricePaise: 1400, // ₹14/packet
    allowedUnits: ['packet', 'pcs'],
  },
  {
    id: 'p-eggs',
    name: 'Eggs',
    aliases: [
      'eggs', 'egg', 'anda', 'ande',
      'अंडा', 'अंडे',
      'ઈંડા', 'ઇંડા', 'ઈંડું'
    ],
    baseUnit: 'pcs',
    pricePaise: 700, // ₹7/pc
    allowedUnits: ['pcs', 'dozen'],
  },
  {
    id: 'p-milk',
    name: 'Milk',
    aliases: [
      'milk', 'doodh', 'dudh',
      'दूध', 'दोध',
      'દૂધ'
    ],
    baseUnit: 'l',
    pricePaise: 5600, // ₹56/l
    allowedUnits: ['l', 'ml'],
  },
  {
    id: 'p-toor-dal',
    name: 'Toor Dal',
    aliases: [
      'toor dal', 'tuver dal', 'arhar dal', 'tur dal',
      'तूर दाल', 'अरहर दाल',
      'તુવેર દાળ', 'તુવર દાળ'
    ],
    baseUnit: 'kg',
    pricePaise: 16000, // ₹160/kg
    allowedUnits: ['kg', 'g'],
  },
  {
    id: 'p-moong-dal',
    name: 'Moong Dal',
    aliases: [
      'moong dal', 'mung dal', 'mug dal',
      'मूंग दाल',
      'મગ દાળ', 'મગની દાળ'
    ],
    baseUnit: 'kg',
    pricePaise: 12000, // ₹120/kg
    allowedUnits: ['kg', 'g'],
  },
  {
    id: 'p-chana-dal',
    name: 'Chana Dal',
    aliases: [
      'chana dal',
      'चना दाल',
      'ચણા દાળ'
    ],
    baseUnit: 'kg',
    pricePaise: 9000, // ₹90/kg
    allowedUnits: ['kg', 'g'],
  },
  {
    id: 'p-besan',
    name: 'Besan',
    aliases: [
      'besan', 'chana aata', 'gram flour',
      'बेसन', 'चना आटा',
      'બેસન', 'ચણાનો લોટ'
    ],
    baseUnit: 'kg',
    pricePaise: 8000, // ₹80/kg
    allowedUnits: ['kg', 'g'],
  },
  {
    id: 'p-salt',
    name: 'Salt',
    aliases: [
      'salt', 'namak', 'tata salt', 'meethu', 'mithu',
      'नमक', 'टाटा नमक',
      'મીઠું', 'મીઠુ'
    ],
    baseUnit: 'kg',
    pricePaise: 2500, // ₹25/kg
    allowedUnits: ['kg', 'g', 'packet'],
  },
  {
    id: 'p-haldi',
    name: 'Haldi Powder',
    aliases: [
      'haldi', 'turmeric', 'haldi powder',
      'हल्दी', 'हल्दी पाउडर',
      'હળદર', 'હળદર પાવડર'
    ],
    baseUnit: 'kg',
    pricePaise: 26000, // ₹260/kg
    allowedUnits: ['kg', 'g', 'packet'],
  },
  {
    id: 'p-mirchi',
    name: 'Mirchi Powder',
    aliases: [
      'mirchi powder', 'lal mirch', 'red chilli powder', 'chilli powder', 'mirchi',
      'लाल मिर्च', 'मिर्ची पाउडर', 'मिर्ची',
      'મરચું', 'લાલ મરચું', 'મરચી'
    ],
    baseUnit: 'kg',
    pricePaise: 32000, // ₹320/kg
    allowedUnits: ['kg', 'g', 'packet'],
  },
  {
    id: 'p-dhaniya-jeera',
    name: 'Dhaniya Jeera Powder',
    aliases: [
      'dhaniya powder', 'jeera powder', 'dhana jeeru', 'coriander cumin powder',
      'धनिया पाउडर', 'जीरा पाउडर', 'धनिया जीरा पाउडर',
      'ધાણાજીરું', 'ધાણા જીરું'
    ],
    baseUnit: 'kg',
    pricePaise: 28000, // ₹280/kg
    allowedUnits: ['kg', 'g', 'packet'],
  },
  {
    id: 'p-poha',
    name: 'Poha',
    aliases: [
      'poha', 'pauva', 'flattened rice',
      'पोहा', 'पौवा',
      'પૌંઆ', 'પૌવા'
    ],
    baseUnit: 'kg',
    pricePaise: 5000, // ₹50/kg
    allowedUnits: ['kg', 'g'],
  },
  {
    id: 'p-suji',
    name: 'Suji / Rava',
    aliases: [
      'suji', 'sooji', 'rava', 'semolina',
      'सूजी', 'रवा',
      'સોજી', 'રવો'
    ],
    baseUnit: 'kg',
    pricePaise: 4500, // ₹45/kg
    allowedUnits: ['kg', 'g'],
  },
  {
    id: 'p-soap',
    name: 'Bath Soap',
    aliases: [
      'soap', 'sabun', 'bath soap', 'lifebuoy', 'lux',
      'साबुन', 'लाईफबॉय', 'लक्स',
      'સાબુ', 'લાઇફબૉય', 'લક્સ'
    ],
    baseUnit: 'pcs',
    pricePaise: 3500, // ₹35/pc
    allowedUnits: ['pcs'],
  },
  {
    id: 'p-washing-powder',
    name: 'Washing Powder',
    aliases: [
      'washing powder', 'surf', 'surf excel', 'detergent',
      'वाशिंग पाउडर', 'सर्फ', 'डिटर्जेंट',
      'વોશિંગ પાવડર', 'સર્ફ'
    ],
    baseUnit: 'kg',
    pricePaise: 14000, // ₹140/kg
    allowedUnits: ['kg', 'g', 'packet'],
  },
  {
    id: 'p-toothpaste',
    name: 'Toothpaste',
    aliases: [
      'toothpaste', 'colgate', 'dant manjan',
      'पेस्ट', 'कोलगेट', 'दंत मंजन',
      'ટૂથપેસ્ટ', 'કોલગેટ'
    ],
    baseUnit: 'pcs',
    pricePaise: 5500, // ₹55/pc
    allowedUnits: ['pcs'],
  },
  {
    id: 'p-ghee',
    name: 'Desi Ghee',
    aliases: [
      'ghee', 'desi ghee', 'cow ghee', 'amul ghee',
      'घी', 'देशी घी', 'गाय का घी',
      'ઘી', 'દેશી ઘી', 'ગાયનું ઘી'
    ],
    baseUnit: 'kg',
    pricePaise: 65000, // ₹650/kg
    allowedUnits: ['kg', 'g', 'l', 'ml'],
    densityKgPerL: 0.90,
  },
];

/**
 * Generic ambiguous groups where generic aliases must NEVER be auto-resolved
 * to one single item. If the query matches a generic key, return candidates.
 */
export const GENERIC_AMBIGUITIES: Record<string, string[]> = {
  // Oils
  tel: ['p-refined-oil', 'p-groundnut-oil', 'p-mustard-oil'],
  oil: ['p-refined-oil', 'p-groundnut-oil', 'p-mustard-oil'],
  'cooking oil': ['p-refined-oil', 'p-groundnut-oil', 'p-mustard-oil'],
  तेल: ['p-refined-oil', 'p-groundnut-oil', 'p-mustard-oil'],
  તેલ: ['p-refined-oil', 'p-groundnut-oil', 'p-mustard-oil'],

  // Biscuits
  biscuit: ['p-britannia-biscuit', 'p-parle-g'],
  biscuits: ['p-britannia-biscuit', 'p-parle-g'],
  biskit: ['p-britannia-biscuit', 'p-parle-g'],
  बिस्कुट: ['p-britannia-biscuit', 'p-parle-g'],
  बिस्किट: ['p-britannia-biscuit', 'p-parle-g'],
  બિસ્કિટ: ['p-britannia-biscuit', 'p-parle-g'],

  // Dal / Lentils
  dal: ['p-toor-dal', 'p-moong-dal', 'p-chana-dal'],
  daal: ['p-toor-dal', 'p-moong-dal', 'p-chana-dal'],
  दाल: ['p-toor-dal', 'p-moong-dal', 'p-chana-dal'],
  દાળ: ['p-toor-dal', 'p-moong-dal', 'p-chana-dal'],
};
