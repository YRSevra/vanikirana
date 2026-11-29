import { describe, it, expect, beforeEach } from 'vitest';
import httpMocks from 'node-mocks-http';
import { createApp } from './index';
import { Express } from 'express';

describe('VaniKirana Backend API Integration Tests', () => {
  let app: Express;

  beforeEach(() => {
    const instance = createApp(':memory:');
    app = instance.app;
  });

  function dispatch(options: httpMocks.RequestOptions): Promise<httpMocks.MockResponse<any>> {
    return new Promise((resolve) => {
      const req = httpMocks.createRequest(options);
      const res = httpMocks.createResponse({
        eventEmitter: require('events').EventEmitter,
      });

      res.on('end', () => {
        resolve(res);
      });

      (app as any).handle(req, res);
    });
  }

  describe('GET /api/health', () => {
    it('returns { ok: true } with status 200', async () => {
      const res = await dispatch({
        method: 'GET',
        url: '/api/health',
      });

      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res._getData())).toEqual({ ok: true });
    });
  });

  describe('GET /api/products', () => {
    it('returns all seeded products with correct initial prices', async () => {
      const res = await dispatch({
        method: 'GET',
        url: '/api/products',
      });

      expect(res.statusCode).toBe(200);
      const data = JSON.parse(res._getData());
      expect(Array.isArray(data)).toBe(true);
      expect(data.length).toBeGreaterThanOrEqual(25);

      const aata = data.find((p: any) => p.id === 'p-aata');
      expect(aata).toBeDefined();
      expect(aata.pricePaise).toBe(4200);
      expect(aata.baseUnit).toBe('kg');

      const refinedOil = data.find((p: any) => p.id === 'p-refined-oil');
      expect(refinedOil.pricePaise).toBe(16000);
      expect(refinedOil.densityKgPerL).toBe(0.91);
    });
  });

  describe('PUT /api/products/:id', () => {
    it('updates product price with valid integer paise', async () => {
      const res = await dispatch({
        method: 'PUT',
        url: '/api/products/p-aata',
        body: { pricePaise: 4500 },
      });

      expect(res.statusCode).toBe(200);
      const updated = JSON.parse(res._getData());
      expect(updated.id).toBe('p-aata');
      expect(updated.pricePaise).toBe(4500);

      // Verify persistence by fetching products
      const getRes = await dispatch({ method: 'GET', url: '/api/products' });
      const products = JSON.parse(getRes._getData());
      const p = products.find((x: any) => x.id === 'p-aata');
      expect(p.pricePaise).toBe(4500);
    });

    it('rejects negative pricePaise with HTTP 400', async () => {
      const res = await dispatch({
        method: 'PUT',
        url: '/api/products/p-aata',
        body: { pricePaise: -500 },
      });

      expect(res.statusCode).toBe(400);
      const data = JSON.parse(res._getData());
      expect(data.error).toBe('Invalid pricePaise');
    });

    it('rejects float pricePaise with HTTP 400', async () => {
      const res = await dispatch({
        method: 'PUT',
        url: '/api/products/p-aata',
        body: { pricePaise: 42.5 },
      });

      expect(res.statusCode).toBe(400);
      const data = JSON.parse(res._getData());
      expect(data.error).toBe('Invalid pricePaise');
    });

    it('returns 404 for unknown product id', async () => {
      const res = await dispatch({
        method: 'PUT',
        url: '/api/products/non-existent-product',
        body: { pricePaise: 1000 },
      });

      expect(res.statusCode).toBe(404);
      const data = JSON.parse(res._getData());
      expect(data.error).toBe('Product not found');
    });
  });

  describe('POST /api/transactions', () => {
    it('recomputes totals server-side and saves Golden Order transaction', async () => {
      // Golden Order:
      // 2 kg Aata @ ₹42 = 8400 paise
      // 1 packet Britannia @ ₹20 = 2000 paise
      // 500 g Refined Oil @ ₹160/kg = 8000 paise
      // Total: 18400 paise
      const res = await dispatch({
        method: 'POST',
        url: '/api/transactions',
        body: {
          transcript: 'Do kilo Aata, ek packet Britannia biscuit aur 500 gram refined tel',
          language: 'hi',
          lines: [
            { productId: 'p-aata', qtyMilli: 2000, unit: 'kg' },
            { productId: 'p-britannia-biscuit', qtyMilli: 1000, unit: 'packet' },
            { productId: 'p-refined-oil', qtyMilli: 500, unit: 'kg' },
          ],
        },
      });

      expect(res.statusCode).toBe(201);
      const data = JSON.parse(res._getData());
      expect(data.ok).toBe(true);
      expect(data.transaction.totalPaise).toBe(18400);
      expect(data.transaction.itemCount).toBe(3);
      expect(data.transaction.lines).toHaveLength(3);

      expect(data.transaction.lines[0].lineTotalPaise).toBe(8400);
      expect(data.transaction.lines[1].lineTotalPaise).toBe(2000);
      expect(data.transaction.lines[2].lineTotalPaise).toBe(8000);
    });

    it('never trusts client-calculated totals (security validation)', async () => {
      const res = await dispatch({
        method: 'POST',
        url: '/api/transactions',
        body: {
          transcript: '2 kg aata',
          language: 'en',
          clientTotalPaise: 100, // Client tries to spoof total
          lines: [{ productId: 'p-aata', qtyMilli: 2000, unit: 'kg' }],
        },
      });

      expect(res.statusCode).toBe(201);
      const data = JSON.parse(res._getData());
      // Must be recalculated using DB price: 2000 * 4200 / 1000 = 8400 paise
      expect(data.transaction.totalPaise).toBe(8400);
    });

    it('rejects transaction with invalid productId with HTTP 400', async () => {
      const res = await dispatch({
        method: 'POST',
        url: '/api/transactions',
        body: {
          transcript: 'fake product',
          language: 'en',
          lines: [{ productId: 'unknown-id', qtyMilli: 1000, unit: 'kg' }],
        },
      });

      expect(res.statusCode).toBe(400);
      const data = JSON.parse(res._getData());
      expect(data.error).toBe('Product not found');
    });

    it('rejects transaction with empty lines array with HTTP 400', async () => {
      const res = await dispatch({
        method: 'POST',
        url: '/api/transactions',
        body: {
          transcript: 'empty order',
          language: 'en',
          lines: [],
        },
      });

      expect(res.statusCode).toBe(400);
      const data = JSON.parse(res._getData());
      expect(data.error).toBe('Invalid lines');
    });

    it('rejects transaction with incompatible unit with HTTP 400', async () => {
      const res = await dispatch({
        method: 'POST',
        url: '/api/transactions',
        body: {
          transcript: '2 packet aata',
          language: 'en',
          lines: [{ productId: 'p-aata', qtyMilli: 2000, unit: 'packet' }],
        },
      });

      expect(res.statusCode).toBe(400);
      const data = JSON.parse(res._getData());
      expect(data.error).toBe('Invalid unit');
    });
  });

  describe('GET /api/transactions', () => {
    it('returns saved transactions list ordered by creation date', async () => {
      await dispatch({
        method: 'POST',
        url: '/api/transactions',
        body: {
          transcript: 'Order 1',
          language: 'hi',
          lines: [{ productId: 'p-maggi', qtyMilli: 1000, unit: 'packet' }],
        },
      });

      await dispatch({
        method: 'POST',
        url: '/api/transactions',
        body: {
          transcript: 'Order 2',
          language: 'gu',
          lines: [{ productId: 'p-milk', qtyMilli: 1000, unit: 'l' }],
        },
      });

      const res = await dispatch({
        method: 'GET',
        url: '/api/transactions?limit=10',
      });

      expect(res.statusCode).toBe(200);
      const list = JSON.parse(res._getData());
      expect(Array.isArray(list)).toBe(true);
      expect(list.length).toBe(2);
      expect(list[0].transcript).toBe('Order 2');
      expect(list[1].transcript).toBe('Order 1');
    });
  });
});
