import { initDatabase, getAllProducts } from './db';
import { SEED_PRODUCTS } from '../shared/products';

export function runSeed(dbPath?: string): void {
  const db = initDatabase(dbPath);
  const products = getAllProducts(db);
  console.log(`[Seed] Database initialized. Current product count: ${products.length}`);
}

if (process.argv[1] && process.argv[1].endsWith('seed.ts')) {
  runSeed();
}
