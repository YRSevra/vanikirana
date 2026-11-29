import { Router, Request, Response } from 'express';
import Database from 'better-sqlite3';
import {
  getAllProducts,
  getProductById,
  getProductByBarcode,
  createProduct,
  updateProduct,
  deleteProduct,
  reduceProductStock,
  updateProductPrice,
  saveTransaction,
  getTransactions,
  getTransactionById,
} from './db';
import { roundHalfUpPaise } from '../shared/billing';
import { parseOrder } from '../shared/parser';
import { BillLine, Product } from '../shared/types';
import { generateInvoicePdf } from '../shared/pdf';

export function createRouter(db: Database.Database): Router {
  const router = Router();

  // GET /api/health
  router.get('/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // GET /api/products
  router.get('/products', (_req: Request, res: Response) => {
    try {
      const products = getAllProducts(db);
      res.json(products);
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to retrieve products', message: err.message });
    }
  });

  // GET /api/products/barcode/:barcode
  router.get('/products/barcode/:barcode', (req: Request, res: Response) => {
    try {
      const barcode = req.params.barcode as string;
      const product = getProductByBarcode(db, barcode);
      if (!product) {
        return res.status(404).json({
          error: 'Product not found',
          message: `No product found with barcode '${barcode}'`,
        });
      }
      res.json(product);
    } catch (err: any) {
      res.status(500).json({ error: 'Barcode lookup failed', message: err.message });
    }
  });

  // POST /api/products (Add new product)
  router.post('/products', (req: Request, res: Response) => {
    try {
      const { name, baseUnit, pricePaise, allowedUnits, barcode, stockQtyMilli, lowStockThreshold, aliases, densityKgPerL } = req.body;
      if (!name || typeof name !== 'string') {
        return res.status(400).json({ error: 'Invalid name', message: 'Product name is required' });
      }
      if (typeof pricePaise !== 'number' || !Number.isInteger(pricePaise) || pricePaise < 0) {
        return res.status(400).json({ error: 'Invalid pricePaise', message: 'pricePaise must be a non-negative integer' });
      }

      const id = req.body.id || `p-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Math.random().toString(36).substring(2, 6)}`;
      const created = createProduct(db, {
        id,
        name,
        aliases: aliases || [name.toLowerCase()],
        baseUnit: baseUnit || 'packet',
        pricePaise,
        allowedUnits: allowedUnits || [baseUnit || 'packet'],
        densityKgPerL,
        barcode: barcode ? String(barcode).trim() : undefined,
        stockQtyMilli: stockQtyMilli ?? 50000,
        lowStockThreshold: lowStockThreshold ?? 10000,
      });

      res.status(201).json(created);
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to create product', message: err.message });
    }
  });

  // PUT /api/products/:id (Update product details, price, or stock)
  router.put('/products/:id', (req: Request, res: Response) => {
    const id = req.params.id as string;
    const { pricePaise, stockQtyMilli, name, barcode, lowStockThreshold, allowedUnits, baseUnit, aliases } = req.body;

    if (pricePaise !== undefined && (typeof pricePaise !== 'number' || !Number.isInteger(pricePaise) || pricePaise < 0)) {
      return res.status(400).json({
        error: 'Invalid pricePaise',
        message: 'pricePaise must be a non-negative integer representing paise',
      });
    }

    try {
      const updated = updateProduct(db, id, {
        ...(pricePaise !== undefined ? { pricePaise } : {}),
        ...(stockQtyMilli !== undefined ? { stockQtyMilli } : {}),
        ...(name !== undefined ? { name } : {}),
        ...(barcode !== undefined ? { barcode } : {}),
        ...(lowStockThreshold !== undefined ? { lowStockThreshold } : {}),
        ...(allowedUnits !== undefined ? { allowedUnits } : {}),
        ...(baseUnit !== undefined ? { baseUnit } : {}),
        ...(aliases !== undefined ? { aliases } : {}),
      });

      if (!updated) {
        return res.status(404).json({ error: 'Product not found', message: `No product with id '${id}'` });
      }
      res.json(updated);
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to update product', message: err.message });
    }
  });

  // DELETE /api/products/:id (Delete product)
  router.delete('/products/:id', (req: Request, res: Response) => {
    const id = req.params.id as string;
    try {
      const deleted = deleteProduct(db, id);
      if (!deleted) {
        return res.status(404).json({ error: 'Product not found', message: `No product with id '${id}'` });
      }
      res.json({ ok: true, id });
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to delete product', message: err.message });
    }
  });

  // POST /api/transactions
  router.post('/transactions', (req: Request, res: Response) => {
    const { lines, language, transcript } = req.body;

    // Basic body validations
    if (!Array.isArray(lines) || lines.length === 0) {
      return res.status(400).json({
        error: 'Invalid lines',
        message: 'Transaction must contain a non-empty array of lines',
      });
    }

    if (typeof language !== 'string' || !language.trim()) {
      return res.status(400).json({
        error: 'Invalid language',
        message: 'Language must be a non-empty string',
      });
    }

    if (typeof transcript !== 'string') {
      return res.status(400).json({
        error: 'Invalid transcript',
        message: 'Transcript must be a string',
      });
    }

    // Recompute totals server-side using current database prices
    const verifiedLines: BillLine[] = [];
    let serverTotalPaise = 0;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      if (!line.productId || typeof line.productId !== 'string') {
        return res.status(400).json({
          error: 'Invalid line item',
          message: `Line ${i + 1}: Missing or invalid productId`,
        });
      }

      const product = getProductById(db, line.productId);
      if (!product) {
        return res.status(400).json({
          error: 'Product not found',
          message: `Line ${i + 1}: Product '${line.productId}' does not exist in database`,
        });
      }

      const qtyMilli = Number(line.qtyMilli);
      if (!Number.isInteger(qtyMilli) || qtyMilli <= 0) {
        return res.status(400).json({
          error: 'Invalid quantity',
          message: `Line ${i + 1}: qtyMilli must be a positive integer`,
        });
      }

      const unit = line.unit;
      if (!unit || !product.allowedUnits.includes(unit)) {
        return res.status(400).json({
          error: 'Invalid unit',
          message: `Line ${i + 1}: Unit '${unit}' is not allowed for product '${product.name}'`,
        });
      }

      // Calculate exact line total using database price with pure integer half-up rounding
      const unitPricePaise = product.pricePaise;
      const lineTotalPaise = roundHalfUpPaise(qtyMilli, unitPricePaise);

      verifiedLines.push({
        productId: product.id,
        name: product.name,
        qtyMilli,
        unit,
        unitPricePaise,
        lineTotalPaise,
      });

      serverTotalPaise += lineTotalPaise;
    }

    const txId = `tx_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

    try {
      const saved = saveTransaction(db, {
        id: txId,
        transcript,
        language,
        totalPaise: serverTotalPaise,
        itemCount: verifiedLines.length,
        lines: verifiedLines,
      });

      // Automatically reduce product inventory stock in SQLite
      try {
        reduceProductStock(db, verifiedLines);
      } catch (stockErr) {
        console.warn('[VaniKirana] Stock reduction warning:', stockErr);
      }

      res.status(201).json({
        ok: true,
        transaction: {
          ...saved,
          lines: verifiedLines,
        },
      });
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to save transaction', message: err.message });
    }
  });

  // GET /api/transactions
  router.get('/transactions', (req: Request, res: Response) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 20;
      const transactions = getTransactions(db, limit);
      res.json(transactions);
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to retrieve transactions', message: err.message });
    }
  });

  // GET /api/transactions/:id
  router.get('/transactions/:id', (req: Request, res: Response) => {
    try {
      const tx = getTransactionById(db, req.params.id as string);
      if (!tx) {
        return res.status(404).json({ error: 'Transaction not found', message: `No transaction with id '${req.params.id}'` });
      }
      res.json(tx);
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to retrieve transaction', message: err.message });
    }
  });

  // GET /api/transactions/:id/pdf
  router.get('/transactions/:id/pdf', (req: Request, res: Response) => {
    try {
      const tx = getTransactionById(db, req.params.id as string);
      if (!tx) {
        return res.status(404).json({ error: 'Transaction not found', message: `No transaction with id '${req.params.id}'` });
      }

      const pdfBytes = generateInvoicePdf({
        id: tx.id,
        createdAt: tx.createdAt,
        language: tx.language,
        transcript: tx.transcript,
        totalPaise: tx.totalPaise,
        itemCount: tx.itemCount,
        lines: tx.lines,
      });

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="VaniKirana_Bill_${tx.id}.pdf"`);
      res.send(Buffer.from(pdfBytes));
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to generate PDF', message: err.message });
    }
  });

  // POST /api/parse (convenience parser endpoint)
  router.post('/parse', (req: Request, res: Response) => {
    const { text } = req.body;
    if (typeof text !== 'string') {
      return res.status(400).json({ error: 'Invalid text', message: 'text must be a string' });
    }

    const products = getAllProducts(db);
    const parsed = parseOrder(text, products);
    res.json({ ok: true, lines: parsed });
  });

  return router;
}
