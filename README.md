# VaniKirana 2.0 — Smart Kirana Business Management & Voice Billing

> **Store Identity:** Shree Ganesh Kirana (श्री गणेश किराना)<br/>
> **Branch:** `feature/smart-inventory-business-management`<br/>
> **GitHub Repository:** [https://github.com/YRSevra/vanikirana](https://github.com/YRSevra/vanikirana)

---

## 1. Executive Summary & Vision

Across India, millions of neighborhood Kirana shopkeepers handle hundreds of rapid customer transactions daily. During rush hours, a shopkeeper is simultaneously weighing produce, locating packaged goods, managing multi-customer queues, receiving supplier stock, tracking shop expenses, and calculating real profit while communicating in mixed mother-tongue dialects (Hindi, Gujarati, Hinglish, regional terminology).

Traditional Point-of-Sale (POS) systems fail Kirana stores because:
1. **Manual Data Entry Bottleneck:** Typing on keyboards or touchscreens slows down counter operations.
2. **False Profit Sense:** Confusing cash-in-hand with actual profit without deducting the Cost of Goods Sold (COGS) and shop operating expenses.
3. **Inventory Blindspots:** Shopkeepers physically search shelves or warehouses to guess what needs replenishment.
4. **Disjointed Accounting:** Operating expenses (rent, electricity, salaries, transport) are lost on paper slips.

### Target Users
- **Tier 2/3 and Village Kirana Stores:** Small family-run grocers who prefer vernacular voice input (Hindi, Gujarati, regional terms) over complex English POS software.
- **Urban Neighborhood Groceries:** Busy standalone shops handling high customer volumes during peak morning and evening rush hours.
- **Semi-Digital Micro-Retailers:** Shopkeepers currently relying on paper bahi-khata notebooks who want automated inventory, expense tracking, and true profit analytics without friction.

### The VaniKirana 2.0 Solution
**VaniKirana 2.0 (वाणी किराना)** transforms voice-first billing into a practical, comprehensive **Smart Kirana Shop Management System** tailored for Indian village, small-town, and urban grocery stores.

---

## 2. Core Business Management Modules

### 🎙️ 1. Voice-First & Barcode Billing Counter
- **Natural Multi-Dialect Voice Flow:** Shopkeeper taps mic and speaks naturally in Hindi, Gujarati, Hinglish, or English.
- **Continuous Multi-Item Parsing:** Recognizes continuous sentences (e.g. *"2 kilo aata 2 kilo chini 1 packet Maggi 1 litre milk"*), automatically separating distinct line items.
- **Hardware & Camera Barcode Scanner:** Scan barcodes with camera or USB/Bluetooth laser scanners for instant 1-click cart addition.
- **Multi-Customer Billing Sessions:** Switch between concurrent customer carts (Customer #1, Customer #2, etc.) during rush hours without losing active bills.
- **A4 Invoice & 80mm Thermal Receipt Generator:** View, print, and download professional PDF bills with store branding.
- **Post-Checkout Auto-Empty Reset:** Saves transaction, reduces product stock automatically, and resets workspace for the next customer.

### 📦 2. Smart Inventory & Price Catalog
- **Full Product Master:** Tracks product name, category, barcode/SKU, selling price, purchase cost basis, stock quantity, allowed units, minimum threshold, supplier name, and last purchase date.
- **Category & Stock Health Filtering:** Filter by Category, Low Stock, or Out of Stock in one click.
- **Real-Time Margin Tracking:** Automatically calculates gross margin percentage for every item in store.
- **Instant Product CRUD:** Add new products, update prices, modify stock, and delete discontinued items.

### 📥 3. New Stock / Purchase Entry (माल आवक)
- **Supplier Goods Receiving:** Record incoming goods with product selection, received quantity, unit purchase price, supplier name, and purchase date.
- **Automatic Stock Increase:** Available inventory increases automatically upon saving.
- **Weighted Average Cost Basis:** Maintains accurate cost basis when purchase prices fluctuate over time.
- **Purchase History Log:** Complete searchable log of previous stock entries with dates, quantities, and suppliers.
- **Input Guardrails:** Rejects invalid negative quantities and invalid prices.

### ⚡ 4. Automatic Stock Deduction After Billing
- **Atomic Database Transactions:** Confirmation and stock deduction are wrapped in a single SQLite ACID transaction.
- **Stock Movement Audit Log:** Every sale, purchase, and adjustment records before-and-after stock quantities with transaction reference IDs.
- **Idempotency & Double Deduction Protection:** Rejects duplicate transaction IDs, guaranteeing stock is never deducted twice.
- **Stock Bounds Enforcement:** Prevents negative inventory unless an explicit override is authorized.

### 🔔 5. Smart Reorder List (री-ऑर्डर)
- **Automated Low-Stock Detection:** Automatically lists products at or below minimum threshold (`currentStock <= lowStockThreshold`).
- **Dynamic Replenishment Calculations:** Suggests purchase quantities based on target thresholds.
- **Editable Suggestions:** Shopkeeper can manually adjust proposed quantities directly on the screen.
- **1-Click Purchase Entry:** Click *"Order Stock"* to open the purchase form with the product and suggested quantity pre-filled.

### 💰 6. Shop Expense Management (दुकान खर्चे)
- **Category Tracking:** Record Shop Rent, Employee Salaries, Electricity Bills, Transport / Freight, Internet & Mobile, Packaging Materials, Maintenance, and Other expenses.
- **Payment Method Tracking:** Cash, UPI / QR, Bank Transfer, or Other.
- **Monthly Expense Summaries:** Grouped summaries with category distribution.
- **Clean Accounting Separation:** Operating expenses are strictly isolated from inventory purchase costs.

### 📊 7. Monthly Business Analytics & P&L (असली मुनाफा)
- **Accurate Kirana Financial Formulas:**
  - `Gross Profit = Sales Revenue - Cost of Goods Sold (COGS)`
  - `Net Profit = Gross Profit - Operating Expenses`
- **Distinction Between Cash and Profit:** Clearly separates Sales Revenue, Net Profit, Cash Balance, and Inventory Asset Value.
- **Inventory Asset Valuation:** Computes current total valuation of goods stored on shop shelves.
- **Top Selling Products:** Ranks top products by quantity sold, revenue, and profit contribution.
- **1-Click CSV Exports:** Download Sales CSV, Inventory Stock CSV, Expenses CSV, and P&L Summary CSV.

---

## 3. Technology Stack

| Layer | Technology | Purpose |
|---|---|---|
| **Frontend** | React 18 + TypeScript | Single-page reactive application with zero latency |
| **Styling** | Tailwind CSS 3.4 | Traditional Kirana emerald theme (`#0B5D3B`), warm cream, and responsive cards |
| **Bundler & Test** | Vite 5 + Vitest | Lightning-fast HMR and 126 automated tests across 10 test files |
| **Backend** | Node.js 20 + Express + TypeScript | ACID transactions, REST endpoints, and PDF invoice generation |
| **Database** | SQLite 3 via `better-sqlite3` | WAL mode, foreign keys, indexes, and zero-maintenance local persistence |
| **Voice Processing** | Web Speech API | Multi-dialect speech recognition (`hi-IN`, `gu-IN`, `en-IN`) |
| **Audio Output** | SpeechSynthesis API | Multi-dialect audible bill readout |
| **Barcode Scanner** | Native Camera Stream + Hardware USB/Bluetooth | Hybrid barcode listener supporting camera video and physical laser scanners |

---

## 4. Database Schema

```sql
-- Products Master Catalog
CREATE TABLE products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  aliases TEXT NOT NULL,
  baseUnit TEXT NOT NULL,
  pricePaise INTEGER NOT NULL,          -- Selling price (paise)
  purchasePricePaise INTEGER DEFAULT 0,  -- Cost basis (paise)
  category TEXT DEFAULT 'Grocery',      -- Product category
  allowedUnits TEXT NOT NULL,
  densityKgPerL REAL,
  barcode TEXT,
  stockQtyMilli INTEGER DEFAULT 50000,  -- Current stock in milli-units
  lowStockThreshold INTEGER DEFAULT 10000,
  supplierName TEXT DEFAULT '',
  lastPurchaseDate TEXT,
  updatedAt TEXT NOT NULL
);

-- Customer Transactions
CREATE TABLE transactions (
  id TEXT PRIMARY KEY,
  transcript TEXT NOT NULL,
  language TEXT NOT NULL,
  totalPaise INTEGER NOT NULL,
  itemCount INTEGER NOT NULL,
  lines TEXT NOT NULL,                  -- JSON string of BillLine[]
  createdAt TEXT NOT NULL
);

-- Supplier Purchases / Stock In
CREATE TABLE purchases (
  id TEXT PRIMARY KEY,
  productId TEXT NOT NULL,
  productName TEXT NOT NULL,
  qtyMilli INTEGER NOT NULL,
  unit TEXT NOT NULL,
  purchasePricePaise INTEGER NOT NULL,
  totalCostPaise INTEGER NOT NULL,
  supplierName TEXT,
  purchaseDate TEXT NOT NULL,           -- YYYY-MM-DD
  notes TEXT,
  createdAt TEXT NOT NULL
);

-- Shop Operating Expenses
CREATE TABLE expenses (
  id TEXT PRIMARY KEY,
  amountPaise INTEGER NOT NULL,
  category TEXT NOT NULL,               -- rent, salary, electricity, transport, etc.
  expenseDate TEXT NOT NULL,            -- YYYY-MM-DD
  description TEXT NOT NULL,
  paymentMethod TEXT DEFAULT 'cash',
  createdAt TEXT NOT NULL
);

-- Stock Movement Audit Trail
CREATE TABLE stock_movements (
  id TEXT PRIMARY KEY,
  productId TEXT NOT NULL,
  productName TEXT NOT NULL,
  changeQtyMilli INTEGER NOT NULL,      -- +ve for purchase, -ve for sale
  type TEXT NOT NULL,                   -- 'sale', 'purchase', 'adjustment'
  referenceId TEXT,                     -- txId or purchaseId
  beforeStockMilli INTEGER NOT NULL,
  afterStockMilli INTEGER NOT NULL,
  createdAt TEXT NOT NULL
);
```

---

## 5. API Reference

| Endpoint | Method | Description |
|---|---|---|
| `/api/health` | GET | Healthcheck (`{"ok": true}`) |
| `/api/products` | GET, POST | Retrieve catalog or add new product |
| `/api/products/:id` | PUT, DELETE | Update details/prices or delete product |
| `/api/products/barcode/:barcode` | GET | Lookup product by barcode |
| `/api/transactions` | GET, POST | Atomic checkout with automatic stock deduction |
| `/api/transactions/:id` | GET | Retrieve transaction details |
| `/api/transactions/:id/pdf` | GET | Download generated A4 invoice PDF |
| `/api/purchases` | GET, POST | List stock purchases or record new arrival |
| `/api/expenses` | GET, POST | List operating expenses or record expense |
| `/api/expenses/:id` | DELETE | Delete expense entry |
| `/api/inventory/reorder` | GET | List low-stock products with suggested quantities |
| `/api/inventory/movements` | GET | Stock movement audit trail |
| `/api/analytics/monthly` | GET | Monthly P&L (Sales, COGS, Gross Profit, Expenses, Net Profit) |
| `/api/reports/export-csv` | GET | Download CSV (`type=sales\|inventory\|expenses\|profit-loss`) |

---

## 6. Screenshots & Walkthrough

| Screen | Description |
|---|---|
| ![Billing](./screenshot_v2_billing.png) | **Voice & Barcode Billing:** Multi-customer sessions, voice recognition, itemized table, and total bar |
| ![Inventory](./screenshot_v2_inventory.png) | **Smart Inventory:** Category filtering, stock status badges, selling price, cost, and gross margin % |
| ![Purchases](./screenshot_v2_purchases.png) | **Stock In / Purchases:** Record incoming goods from suppliers; stock and cost basis auto-increase |
| ![Expenses](./screenshot_v2_expenses.png) | **Expense Tracking:** Shop rent, electricity, salaries, transport, and packaging with monthly KPIs |
| ![Reorder](./screenshot_v2_reorder.png) | **Reorder List:** Low-stock alerts, replenishment suggestions, and 1-click purchase order trigger |
| ![Analytics](./screenshot_v2_analytics.png) | **Monthly P&L Analytics:** Sales Revenue, COGS, Gross Profit, Expenses, Net Profit, and CSV exports |

---

## 7. Verification & Test Suite

VaniKirana 2.0 maintains 100% regression safety with **126 automated tests across 10 test suites**:

```bash
npm test
```

```text
 ✓ src/server/business.test.ts (19)
 ✓ src/server/server.test.ts (18)
 ✓ src/shared/session.test.ts (25)
 ✓ src/shared/parser.test.ts (18)
 ✓ src/shared/numbers.test.ts (18)
 ✓ src/shared/units.test.ts (10)
 ✓ src/shared/billing.test.ts (8)
 ✓ src/shared/pdf.test.ts (4)
 ✓ src/client/barcode.test.ts (3)
 ✓ src/client/speech.test.ts (3)

 Test Files  10 passed (10)
      Tests  126 passed (126)
```

TypeScript typecheck and production build:
```bash
npm run typecheck    # 0 errors
npm run build        # Client bundle & Server CommonJS built cleanly
```

---

## 8. How to Run Locally

```bash
# 1. Clone repository and checkout branch
git clone https://github.com/YRSevra/vanikirana.git
cd vanikirana
git checkout feature/smart-inventory-business-management

# 2. Install dependencies
npm install

# 3. Build & start server
npm run build
npm run server
```

Open your browser at: **`http://localhost:8080`**

---

## 9. 60-Second Shopkeeper Demo Script

1. **Voice Billing:**
   - On the **Billing** tab, tap the microphone and speak: *"Do kilo Aata, ek packet Britannia biscuit aur ek packet Maggi"*.
   - Watch the 3 distinct product lines appear itemized with exact prices.
2. **Confirm & Atomic Stock Deduction:**
   - Click *"Confirm & Save Bill"*.
   - The bill is saved permanently, stock is deducted in SQLite, and the workspace automatically clears for Customer #2.
3. **Inspect Inventory:**
   - Click on the **Inventory** tab.
   - Observe that Aata, Biscuit, and Maggi stock counts are reduced by the exact purchased quantities.
4. **Record New Goods Arrival (Stock In):**
   - Click on **Stock In** tab. Select *Maggi*, enter Quantity: *50 packets*, Purchase Price: *₹11.50*, Supplier: *Nestle Distributor*.
   - Click *"Save & Increase Stock"*. Maggi stock instantly increases to reflect new goods.
5. **Record Shop Expense:**
   - Click on **Expenses** tab. Select *Electricity Bills*, enter Amount: *₹1,200*, Description: *Shop meter bill*.
   - Click *"Record Expense"*.
6. **Review Business Profit:**
   - Click on **Analytics & P&L** tab.
   - See Total Sales Revenue, Cost of Goods Sold (COGS), Gross Profit, Operating Expenses, and Actual Net Profit (`Gross Profit - Expenses`).
   - Click *"P&L Summary CSV"* to export the report.

---

## 10. Known Limitations

- **Voice Deletion Sensitivity:** Natural language REMOVE commands (e.g. *"Chini hata do"*) depend on ambient noise and speech recognition fidelity; shopkeepers can always tap the trash icon on any bill line for 1-click manual deletion.
- **Camera Barcode Permissions:** Mobile and browser camera barcode scanning requires standard WebRTC video permissions over HTTPS/localhost. (Hardware USB/Bluetooth laser scanners work universally without permissions).
- **Single-Device Local Database:** SQLite WAL provides zero-latency local resilience for a single counter; multi-terminal cloud synchronization is planned in the roadmap.

---

## 11. Future Roadmap

1. **Multi-Counter Realtime Sync:** Cloud-backed replication with offline-first local fallback for larger kirana stores with multiple billing counters.
2. **Customer Udhar / Khata Book Integration:** Credit account ledger allowing shopkeepers to record customer credit balances and send WhatsApp payment reminders.
3. **Smart Voice Purchase Orders:** Voice-driven goods arrival entry (*"Tata salt ke 20 packet aaye 22 rupaye ke bhav se"*) to match billing ease.
4. **Offline Local Whisper Model:** On-device neural voice recognition for zero-internet rural environments.
5. **Supplier Direct WhatsApp Reorders:** 1-click export of the low-stock reorder list directly to local wholesale distributors via WhatsApp.
