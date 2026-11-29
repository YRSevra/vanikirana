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
    purchasePricePaise: 3400, // ₹34/kg cost
    category: 'Grains & Flours',
    supplierName: 'Shree Ram Flour Mills',
    lastPurchaseDate: '2026-11-20',
    allowedUnits: ['kg', 'g'],
    barcode: '8901725131015',
    stockQtyMilli: 50000,
    lowStockThreshold: 10000,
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
    purchasePricePaise: 1650, // ₹16.50/pkt cost
    category: 'Snacks & Biscuits',
    supplierName: 'Britannia Agencies',
    lastPurchaseDate: '2026-11-22',
    allowedUnits: ['packet', 'pcs'],
    barcode: '8901063012212',
    stockQtyMilli: 40000,
    lowStockThreshold: 10000,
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
    purchasePricePaise: 820, // ₹8.20/pkt cost
    category: 'Snacks & Biscuits',
    supplierName: 'Parle Products Distributor',
    lastPurchaseDate: '2026-11-24',
    allowedUnits: ['packet', 'pcs'],
    barcode: '8901719101031',
    stockQtyMilli: 60000,
    lowStockThreshold: 15000,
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
    purchasePricePaise: 13800, // ₹138/kg cost
    category: 'Edible Oils',
    supplierName: 'Fortune Agro Industries',
    lastPurchaseDate: '2026-11-18',
    allowedUnits: ['kg', 'g', 'l', 'ml'],
    densityKgPerL: 0.91,
    barcode: '8901234001004',
    stockQtyMilli: 35000,
    lowStockThreshold: 8000,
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
    purchasePricePaise: 16500, // ₹165/kg cost
    category: 'Edible Oils',
    supplierName: 'Gujarat Agro Oil Mill',
    lastPurchaseDate: '2026-11-19',
    allowedUnits: ['kg', 'g', 'l', 'ml'],
    densityKgPerL: 0.91,
    barcode: '8901234001005',
    stockQtyMilli: 25000,
    lowStockThreshold: 5000,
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
    purchasePricePaise: 15000, // ₹150/kg cost
    category: 'Edible Oils',
    supplierName: 'Engine Mustard Oil Depo',
    lastPurchaseDate: '2026-11-15',
    allowedUnits: ['kg', 'g', 'l', 'ml'],
    densityKgPerL: 0.91,
    barcode: '8901234001006',
    stockQtyMilli: 30000,
    lowStockThreshold: 5000,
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
    purchasePricePaise: 3800, // ₹38/kg cost
    category: 'Grocery & Staples',
    supplierName: 'Mahalaxmi Sugar Traders',
    lastPurchaseDate: '2026-11-21',
    allowedUnits: ['kg', 'g'],
    barcode: '8901234567890',
    stockQtyMilli: 50000,
    lowStockThreshold: 10000,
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
    purchasePricePaise: 32000, // ₹320/kg cost
    category: 'Beverages',
    supplierName: 'Wagh Bakri Tea Depot',
    lastPurchaseDate: '2026-11-10',
    allowedUnits: ['kg', 'g'],
    barcode: '8901234001008',
    stockQtyMilli: 20000,
    lowStockThreshold: 5000,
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
    purchasePricePaise: 4800, // ₹48/kg cost
    category: 'Grocery & Staples',
    supplierName: 'India Gate Rice Traders',
    lastPurchaseDate: '2026-11-14',
    allowedUnits: ['kg', 'g'],
    barcode: '8901234001009',
    stockQtyMilli: 50000,
    lowStockThreshold: 10000,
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
    purchasePricePaise: 1140, // ₹11.40/pkt cost
    category: 'Snacks & Biscuits',
    supplierName: 'Nestle India Distribution',
    lastPurchaseDate: '2026-11-23',
    allowedUnits: ['packet', 'pcs'],
    barcode: '8901058852274',
    stockQtyMilli: 50000,
    lowStockThreshold: 10000,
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
    purchasePricePaise: 550, // ₹5.50/pc cost
    category: 'Dairy & Eggs',
    supplierName: 'Venkateshwara Poultry Farm',
    lastPurchaseDate: '2026-11-28',
    allowedUnits: ['pcs', 'dozen'],
    barcode: '8901234001011',
    stockQtyMilli: 60000,
    lowStockThreshold: 12000,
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
    purchasePricePaise: 4900, // ₹49/l cost
    category: 'Dairy & Eggs',
    supplierName: 'Amul Dairy Centre',
    lastPurchaseDate: '2026-11-29',
    allowedUnits: ['l', 'ml'],
    barcode: '8901262010051',
    stockQtyMilli: 30000,
    lowStockThreshold: 6000,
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
    purchasePricePaise: 13200, // ₹132/kg cost
    category: 'Pulses & Dal',
    supplierName: 'Mahuva Grain Merchants',
    lastPurchaseDate: '2026-11-16',
    allowedUnits: ['kg', 'g'],
    barcode: '8901234001013',
    stockQtyMilli: 25000,
    lowStockThreshold: 5000,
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
    purchasePricePaise: 9800, // ₹98/kg cost
    category: 'Pulses & Dal',
    supplierName: 'Mahuva Grain Merchants',
    lastPurchaseDate: '2026-11-16',
    allowedUnits: ['kg', 'g'],
    barcode: '8901234001015',
    stockQtyMilli: 20000,
    lowStockThreshold: 5000,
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
    purchasePricePaise: 7400, // ₹74/kg cost
    category: 'Pulses & Dal',
    supplierName: 'Mahuva Grain Merchants',
    lastPurchaseDate: '2026-11-16',
    allowedUnits: ['kg', 'g'],
    barcode: '8901234001016',
    stockQtyMilli: 25000,
    lowStockThreshold: 5000,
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
    purchasePricePaise: 6500, // ₹65/kg cost
    category: 'Grains & Flours',
    supplierName: 'Shree Ram Flour Mills',
    lastPurchaseDate: '2026-11-20',
    allowedUnits: ['kg', 'g'],
    barcode: '8901234001014',
    stockQtyMilli: 30000,
    lowStockThreshold: 6000,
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
    purchasePricePaise: 2050, // ₹20.50/kg cost
    category: 'Grocery & Staples',
    supplierName: 'Tata Consumer Products',
    lastPurchaseDate: '2026-11-25',
    allowedUnits: ['kg', 'g', 'packet'],
    barcode: '8904043901004',
    stockQtyMilli: 50000,
    lowStockThreshold: 10000,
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
    purchasePricePaise: 21000, // ₹210/kg cost
    category: 'Spices & Masala',
    supplierName: 'Everest Spices Agency',
    lastPurchaseDate: '2026-11-12',
    allowedUnits: ['kg', 'g', 'packet'],
    barcode: '8901234001019',
    stockQtyMilli: 15000,
    lowStockThreshold: 3000,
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
    purchasePricePaise: 26000, // ₹260/kg cost
    category: 'Spices & Masala',
    supplierName: 'Everest Spices Agency',
    lastPurchaseDate: '2026-11-12',
    allowedUnits: ['kg', 'g', 'packet'],
    barcode: '8901234001020',
    stockQtyMilli: 15000,
    lowStockThreshold: 3000,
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
    purchasePricePaise: 22500, // ₹225/kg cost
    category: 'Spices & Masala',
    supplierName: 'Everest Spices Agency',
    lastPurchaseDate: '2026-11-12',
    allowedUnits: ['kg', 'g', 'packet'],
    barcode: '8901234001021',
    stockQtyMilli: 15000,
    lowStockThreshold: 3000,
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
    purchasePricePaise: 4000, // ₹40/kg cost
    category: 'Grocery & Staples',
    supplierName: 'Madhya Pradesh Poha Mills',
    lastPurchaseDate: '2026-11-18',
    allowedUnits: ['kg', 'g'],
    barcode: '8901234001023',
    stockQtyMilli: 25000,
    lowStockThreshold: 5000,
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
    purchasePricePaise: 3600, // ₹36/kg cost
    category: 'Grains & Flours',
    supplierName: 'Shree Ram Flour Mills',
    lastPurchaseDate: '2026-11-20',
    allowedUnits: ['kg', 'g'],
    barcode: '8901234001024',
    stockQtyMilli: 25000,
    lowStockThreshold: 5000,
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
    purchasePricePaise: 2850, // ₹28.50/pc cost
    category: 'Personal Care',
    supplierName: 'Hindustan Unilever Distributor',
    lastPurchaseDate: '2026-11-22',
    allowedUnits: ['pcs'],
    barcode: '8901396316128',
    stockQtyMilli: 40000,
    lowStockThreshold: 8000,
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
    purchasePricePaise: 11500, // ₹115/kg cost
    category: 'Cleaning & Household',
    supplierName: 'Nirma & Ghadi Wholesalers',
    lastPurchaseDate: '2026-11-19',
    allowedUnits: ['kg', 'g', 'packet'],
    barcode: '8901030383840',
    stockQtyMilli: 30000,
    lowStockThreshold: 6000,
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
    purchasePricePaise: 4400, // ₹44/pc cost
    category: 'Personal Care',
    supplierName: 'Colgate-Palmolive Distribution',
    lastPurchaseDate: '2026-11-22',
    allowedUnits: ['pcs'],
    barcode: '8901314010527',
    stockQtyMilli: 30000,
    lowStockThreshold: 6000,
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
    purchasePricePaise: 56000, // ₹560/kg cost
    category: 'Dairy & Eggs',
    supplierName: 'Amul Dairy Centre',
    lastPurchaseDate: '2026-11-26',
    allowedUnits: ['kg', 'g', 'l', 'ml'],
    densityKgPerL: 0.90,
    barcode: '8901234001028',
    stockQtyMilli: 15000,
    lowStockThreshold: 3000,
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
