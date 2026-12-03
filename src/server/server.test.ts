import { describe, it, expect, beforeEach, afterEach } from 'vitest';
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

  describe('GET /api/products/barcode/:barcode', () => {
    it('looks up product by barcode successfully', async () => {
      const res = await dispatch({
        method: 'GET',
        url: '/api/products/barcode/8901058852274',
      });

      expect(res.statusCode).toBe(200);
      const prod = JSON.parse(res._getData());
      expect(prod.id).toBe('p-maggi');
      expect(prod.name).toBe('Maggi');
      expect(prod.barcode).toBe('8901058852274');
    });

    it('returns 404 for non-existent barcode', async () => {
      const res = await dispatch({
        method: 'GET',
        url: '/api/products/barcode/9999999999999',
      });

      expect(res.statusCode).toBe(404);
      const data = JSON.parse(res._getData());
      expect(data.error).toBe('Product not found');
    });
  });

  describe('POST & DELETE /api/products (Inventory CRUD)', () => {
    it('creates a new product and then deletes it', async () => {
      const createRes = await dispatch({
        method: 'POST',
        url: '/api/products',
        body: {
          name: 'Kurkure Chilli Chatka',
          baseUnit: 'packet',
          pricePaise: 2000,
          barcode: '8901491101888',
          stockQtyMilli: 45000,
        },
      });

      expect(createRes.statusCode).toBe(201);
      const created = JSON.parse(createRes._getData());
      expect(created.name).toBe('Kurkure Chilli Chatka');
      expect(created.barcode).toBe('8901491101888');
      expect(created.pricePaise).toBe(2000);

      // Verify barcode lookup works for new product
      const lookupRes = await dispatch({
        method: 'GET',
        url: '/api/products/barcode/8901491101888',
      });
      expect(lookupRes.statusCode).toBe(200);

      // Delete the product
      const deleteRes = await dispatch({
        method: 'DELETE',
        url: `/api/products/${created.id}`,
      });
      expect(deleteRes.statusCode).toBe(200);

      // Verify it is gone
      const verifyRes = await dispatch({
        method: 'GET',
        url: `/api/products/barcode/8901491101888`,
      });
      expect(verifyRes.statusCode).toBe(404);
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

    it('automatically reduces product inventory stock after checkout', async () => {
      // Check initial stock for Parle-G (60000 milli = 60 packets)
      const initRes = await dispatch({ method: 'GET', url: '/api/products/barcode/8901719101031' });
      const initProd = JSON.parse(initRes._getData());
      const initialStock = initProd.stockQtyMilli;

      // Checkout 3 packets of Parle-G (3000 milli)
      await dispatch({
        method: 'POST',
        url: '/api/transactions',
        body: {
          transcript: '3 packet parle-g',
          language: 'hi',
          lines: [{ productId: 'p-parle-g', qtyMilli: 3000, unit: 'packet' }],
        },
      });

      // Verify stock was reduced by 3000 milli
      const postRes = await dispatch({ method: 'GET', url: '/api/products/barcode/8901719101031' });
      const postProd = JSON.parse(postRes._getData());
      expect(postProd.stockQtyMilli).toBe(initialStock - 3000);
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

    it('retrieves single transaction by ID with lines and details', async () => {
      const createRes = await dispatch({
        method: 'POST',
        url: '/api/transactions',
        body: {
          transcript: 'Aata bill',
          language: 'hi',
          lines: [{ productId: 'p-aata', qtyMilli: 2000, unit: 'kg' }],
        },
      });

      const txId = JSON.parse(createRes._getData()).transaction.id;
      const res = await dispatch({
        method: 'GET',
        url: `/api/transactions/${txId}`,
      });

      expect(res.statusCode).toBe(200);
      const data = JSON.parse(res._getData());
      expect(data.id).toBe(txId);
      expect(data.lines[0].productId).toBe('p-aata');
      expect(data.totalPaise).toBe(8400);
    });

    it('returns downloadable PDF document with valid PDF-1.4 header', async () => {
      const createRes = await dispatch({
        method: 'POST',
        url: '/api/transactions',
        body: {
          transcript: 'PDF bill test',
          language: 'hi',
          lines: [{ productId: 'p-maggi', qtyMilli: 2000, unit: 'packet' }],
        },
      });

      const txId = JSON.parse(createRes._getData()).transaction.id;
      const res = await dispatch({
        method: 'GET',
        url: `/api/transactions/${txId}/pdf`,
      });

      expect(res.statusCode).toBe(200);
      expect(res._getHeaders()['content-type']).toBe('application/pdf');
      expect(res._getHeaders()['content-disposition']).toContain(`VaniKirana_Bill_${txId}.pdf`);

      const raw = res._getData();
      const str = typeof raw === 'string' ? raw : raw.toString('binary');
      expect(str.startsWith('%PDF-1.4')).toBe(true);
      expect(str.includes('%%EOF')).toBe(true);
    });
  });

  describe('Store Access Code Protection (Phase 6 Security Guard)', () => {
    let protectedApp: Express;

    beforeEach(() => {
      process.env.STORE_ACCESS_CODE = 'kirana-secret-1234';
      const instance = createApp(':memory:');
      protectedApp = instance.app;
    });

    afterEach(() => {
      delete process.env.STORE_ACCESS_CODE;
    });

    function dispatchProtected(options: httpMocks.RequestOptions): Promise<httpMocks.MockResponse<any>> {
      return new Promise((resolve) => {
        const req = httpMocks.createRequest(options);
        const res = httpMocks.createResponse({
          eventEmitter: require('events').EventEmitter,
        });
        res.on('end', () => resolve(res));
        (protectedApp as any).handle(req, res);
      });
    }

    it('allows read-only GET requests without store access code', async () => {
      const res = await dispatchProtected({ method: 'GET', url: '/api/products' });
      expect(res.statusCode).toBe(200);
    });

    it('blocks mutating POST request without store access code returning HTTP 401', async () => {
      const res = await dispatchProtected({
        method: 'POST',
        url: '/api/transactions',
        body: {
          transcript: 'Do kilo aata',
          language: 'hi',
          lines: [{ productId: 'p-aata', qtyMilli: 2000, unit: 'kg' }],
        },
      });
      expect(res.statusCode).toBe(401);
      const data = JSON.parse(res._getData());
      expect(data.error).toBe('Unauthorized');
    });

    it('allows mutating POST request when correct x-store-access-code header is provided', async () => {
      const res = await dispatchProtected({
        method: 'POST',
        url: '/api/transactions',
        headers: {
          'x-store-access-code': 'kirana-secret-1234',
        },
        body: {
          transcript: 'Do kilo aata',
          language: 'hi',
          lines: [{ productId: 'p-aata', qtyMilli: 2000, unit: 'kg' }],
        },
      });
      expect(res.statusCode).toBe(201);
      const data = JSON.parse(res._getData());
      expect(data.ok).toBe(true);
    });

    it('reports open demo mode on /api/auth/status when STORE_ACCESS_CODE is unset', async () => {
      delete process.env.STORE_ACCESS_CODE;
      const res = await dispatch({ method: 'GET', url: '/api/auth/status' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res._getData())).toEqual({
        requiresAccessCode: false,
        authorized: true,
        demoMode: true,
      });
    });

    it('reports locked and unlocked states on /api/auth/status when STORE_ACCESS_CODE is set', async () => {
      const unauthRes = await dispatchProtected({ method: 'GET', url: '/api/auth/status' });
      expect(unauthRes.statusCode).toBe(200);
      expect(JSON.parse(unauthRes._getData())).toEqual({
        requiresAccessCode: true,
        authorized: false,
        demoMode: false,
      });

      const authRes = await dispatchProtected({
        method: 'GET',
        url: '/api/auth/status',
        headers: { 'x-store-access-code': 'kirana-secret-1234' },
      });
      expect(authRes.statusCode).toBe(200);
      expect(JSON.parse(authRes._getData())).toEqual({
        requiresAccessCode: true,
        authorized: true,
        demoMode: false,
      });
    });

    it('validates access code via POST /api/auth/verify and rejects invalid codes', async () => {
      const badRes = await dispatchProtected({
        method: 'POST',
        url: '/api/auth/verify',
        body: { accessCode: 'wrong-code' },
      });
      expect(badRes.statusCode).toBe(401);

      const goodRes = await dispatchProtected({
        method: 'POST',
        url: '/api/auth/verify',
        body: { accessCode: 'kirana-secret-1234' },
      });
      expect(goodRes.statusCode).toBe(200);
      expect(JSON.parse(goodRes._getData())).toMatchObject({
        ok: true,
        authorized: true,
        requiresAccessCode: true,
      });
    });

    it('does not accept access codes in URL query parameters to prevent secret leakage', async () => {
      const res = await dispatchProtected({
        method: 'POST',
        url: '/api/transactions?access_code=kirana-secret-1234',
        body: {
          transcript: 'Do kilo aata',
          language: 'hi',
          lines: [{ productId: 'p-aata', qtyMilli: 2000, unit: 'kg' }],
        },
      });
      expect(res.statusCode).toBe(401);
    });
  });
});
