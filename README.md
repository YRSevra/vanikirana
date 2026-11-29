# VaniKirana — Voice-First Kirana Billing Assistant

> **Scaler × Wispr Flow Hackathon 2026**<br/>
> **Theme:** Livelihoods and Small Business<br/>
> **Store Identity:** Shree Ganesh Kirana<br/>
> **GitHub Repository:** [https://github.com/YRSevra/vanikirana](https://github.com/YRSevra/vanikirana)

---

## 1. Executive Summary & Problem Statement

Across India, millions of neighborhood Kirana shopkeepers handle hundreds of rapid customer transactions daily. During rush hours, a shopkeeper is simultaneously weighing produce, locating packaged goods, and mental-math calculating totals while communicating in mixed mother-tongue dialects (Hindi, Gujarati, Hinglish, regional terminology).

Traditional Point-of-Sale (POS) systems fail Kirana stores because:
1. **Manual Data Entry Bottleneck:** Typing on keyboards or touchscreens requires stopping manual physical operations.
2. **Language Inflexibility:** Off-the-shelf software requires rigid product SKUs and standard English keyboards.
3. **Loss of Customer Trust:** If a voice system makes silent mistakes or guesses generic items (e.g. charging mustard oil when the customer said generic "tel"), trust evaporates.

### The VaniKirana Solution
**VaniKirana (वाणी किराना)** is a voice-first, trust-centric billing assistant engineered specifically for Indian Kirana shopkeepers.

### Key Features
- **Natural Voice Order Flow:** The shopkeeper simply taps the microphone and speaks naturally in Hindi, Gujarati, Hinglish, or English.
- **Intelligent Multi-Item Parsing:** Recognizes continuous sentences with or without conjunctions (e.g. *"2 kilo aata 2 kilo chini 1 packet Maggi 1 litre milk aur 2 kilo chawal"*), creating distinct product rows automatically.
- **Continuous Speech & Silence Resiliency:** Pausing or waiting between items does not reset transcript; interim and finalized speech chunks accumulate seamlessly on the active bill.
- **Voice REMOVE Intent:** Recognizes spoken deletion commands (e.g. *"Chini hata do"*, *"Sugar remove karo"*, *"Maggi cancel kar do"*) and removes the corresponding line without creating duplicate entries or treating verbal auxiliaries as quantities.
- **Multi-Customer Billing Sessions:** Easily switch between concurrent customer carts (Customer #1, Customer #2, etc.) during rush hours without losing active bills.
- **Post-Checkout Auto-Empty Reset:** Clicking *"Confirm & Save Bill"* archives the completed transaction permanently into SQLite History, clears the transcript/notifications, and automatically initializes a fresh, clean billing session.
- **Zero Silent Mistakes (Trust Lock):** Ambiguous items (e.g. generic *"tel"* or *"biscuit"*) and suspicious quantities (>25 kg, incompatible units) are never silently guessed. Confirmation remains strictly locked until resolved.
- **Pure Integer Mathematical Precision:** All financial calculations strictly operate in integer paise and integer milli-units with exact half-up rounding. Zero floating-point rounding errors.
- **Audible Verification:** Reads the itemized bill aloud in the shopkeeper's selected language using speech synthesis.
- **Instant Persistence:** Stores full transaction histories with audit trails in a local SQLite database.

---

## 2. Technology Stack

| Layer | Technology | Purpose |
|---|---|---|
| **Frontend** | React 18 + TypeScript | Component-driven responsive interface |
| **Styling** | Tailwind CSS 3.4 | Deep green (`#0B5D3B`), emerald (`#10B981`), warm cream (`#FAF8F3`) |
| **Bundler & Test** | Vite + Vitest | Lightning-fast HMR and 94 automated tests across 7 test files |
| **Backend** | Node.js 20 + Express + TypeScript | Strict server-side bill verification & REST APIs |
| **Database** | SQLite 3 via `better-sqlite3` | High-performance, zero-config local WAL persistence |
| **Voice Input** | Web Speech API (`webkitSpeechRecognition`) | Browser-native speech recognition (`hi-IN`, `gu-IN`, `en-IN`) |
| **Voice Output** | SpeechSynthesis API | Multi-dialect audible bill readout |
| **Deployment** | Docker & Docker Compose | Multi-stage production container with healthchecks |

---

## 3. Quick Start & Setup

### Prerequisites
- Node.js 20+ (Node 20 to 24 supported)
- npm 10+
- Google Chrome (recommended for Web Speech API recognition)

### Local Development Setup

```bash
# 1. Clone repository
git clone https://github.com/YRSevra/vanikirana.git
cd vanikirana

# 2. Install dependencies
npm install

# 3. Run test suites (94 automated tests)
npm test

# 4. Run typechecking
npm run typecheck

# 5. Build production bundle
npm run build

# 6. Start server (serves frontend + backend on port 8080)
npm run server
```

Open your browser at: **`http://localhost:8080`**

---

## 4. Docker Deployment

A production-ready Dockerfile and Docker Compose configuration are provided with healthcheck and volume persistence.

```bash
# Build and run with Docker Compose
docker compose up --build
```

Access the application at **`http://localhost:8080`**.<br/>
The database persists across container restarts in the `vanikirana-data` named volume (`/app/data/vanikirana.db`).

To verify container health:
```bash
curl http://localhost:8080/api/health
# Returns: {"ok":true}
```

---

## 5. 60-Second Demo Script

| Second | Action | What to Say / Click | What Happens on Screen |
|---|---|---|---|
| **00:00 - 00:10** | Open Application | Open `http://localhost:8080` | Shows *Shree Ganesh Kirana* dashboard with mic button, sample chips, and itemized bill. |
| **00:10 - 00:25** | Golden Order (Hindi / Hinglish) | Click sample chip: **"Golden Order (₹184)"** or speak: *"Do kilo Aata, ek packet Britannia biscuit aur 500 gram refined tel"* | Parser automatically matches Aata (2 kg @ ₹42 = ₹84), Britannia (1 pkt @ ₹20 = ₹20), and converts 500 g Refined Oil (@ ₹160/kg = ₹80). Total displays **₹184.00 (18400 paise)**. |
| **00:25 - 00:35** | Read Bill Aloud | Click **"Read Aloud"** | Speech synthesis announces bill aloud in Hindi: *"कुल बिल एक सौ चौरासी रुपये हुआ। आटा, दो किलो, चौरासी रुपये..."* |
| **00:35 - 00:45** | Ambiguity Test (Trust Differentiator) | Click sample chip: **"ખાંડ અને તેલ (Gujarati)"** or speak: *"બે કિલો ખાંડ અને અડધો કિલો તેલ"* | Sugar matches 2 kg. Oil is flagged with an **Amber Ambiguous badge**. Confirm button is **LOCKED**. Shopkeeper selects *"Refined Oil"* from candidate dropdown. Lock clears! |
| **00:45 - 00:55** | Confirm & Save | Click **"Confirm & Save Bill"** | Server recomputes total using database prices, validates lines, records transaction, and displays success banner. |
| **00:55 - 01:00** | Audit History & Prices | Click **"History"** drawer | Shows transaction timestamp, language, audio transcript, and item breakdown. |

---

## 6. Multilingual Voice Order Examples

VaniKirana supports seamless transliteration and native script orders:

| Language | Spoken Order | Parsed Bill Items | Total Expected |
|---|---|---|---|
| **Golden Order** | `Do kilo Aata, ek packet Britannia biscuit aur 500 gram refined tel` | Aata (2 kg), Britannia (1 pkt), Refined Oil (0.5 kg) | **₹184.00** (18400 paise) |
| **Hindi (Hinglish)** | `do kilo chini aur dhai sau gram chai patti` | Sugar (2 kg), Chai Patti (250 g) | **₹190.00** (19000 paise) |
| **Hindi (Devanagari)** | `दो किलो आटा और एक पैकेट पारले जी` | Aata (2 kg), Parle-G (1 pkt) | **₹94.00** (9400 paise) |
| **Gujarati** | `બે કિલો ખાંડ અને અડધો કિલો તેલ` | Sugar (2 kg), Generic Oil (Ambiguous flagged) | Requires selection |
| **English** | `one litre milk and half dozen eggs` | Milk (1 L), Eggs (6 pcs) | **₹98.00** (9800 paise) |
| **Mixed / Fractions** | `dedh kilo besan aur teen packet maggi` | Besan (1.5 kg), Maggi (3 packets) | **₹162.00** (16200 paise) |

---

## 7. Mathematical & Billing Integrity

To prevent rounding and precision errors that plague floating-point calculations:
1. **Paise & Milli-Units:** Every price is stored in integer paise (₹42/kg = 4200 paise). Every quantity is stored in integer milli-units (2 kg = 2000 milli; 500 g = 500 milli-kg; 0.333 kg = 333 milli).
2. **Half-Up Line Rounding:**
   $$\text{lineTotalPaise} = \left\lfloor \frac{\text{qtyMilli} \times \text{unitPricePaise} + 500}{1000} \right\rfloor$$
   *Example:* $0.333\text{ kg} \times 4500\text{ paise/kg} = \frac{333 \times 4500 + 500}{1000} = 1499\text{ paise}$.
3. **Server-Side Recomputation:** The backend never trusts client totals. Submitting a tampered `clientTotalPaise: 100` is discarded; the server recalculates the true total from current SQLite catalog prices.

---

## 8. Honest Voice & Internet Limitations

> **Important Disclosure:**
> Voice recognition uses the browser's Web Speech API (`webkitSpeechRecognition`). In Google Chrome and Chromium browsers, this service relies on Google's speech recognition servers, which **require an active internet connection**.
>
> However, **all typing, order parsing, number conversion, inventory management, integer billing calculations, and SQLite database operations execute 100% locally and offline**. If offline, shopkeepers can seamlessly use keyboard or on-screen inputs.

---

## 9. Automated Testing & Verification

VaniKirana has a comprehensive 94-test automated suite across 7 test files with exact expected values across numbers, units, order parsing, integer billing, multi-customer sessions, voice intent recognition, speech recognition buffering, and Express API endpoints.

```bash
npm test
```

### Verified Test Categories:
- **`numbers.test.ts` (18 tests):** ASCII, Devanagari (०-९) and Gujarati (૦-૯) digits; number words 1 to 99; fractions (aadha, dedh, dhai, sava, paune); sau multipliers (dhai sau = 250, do sau = 200); half dozen = 6.
- **`units.test.ts` (10 tests):** Canonical units (kg, g, l, ml, pcs, packet, dozen) and synonyms in English, Hindi and Gujarati; conversions (500 g to 0.5 kg, dozen to 12 pcs); density conversions (0.91 kg/L for oils); incompatible unit detection.
- **`parser.test.ts` (18 tests):** Section 12 test cases 1 through 10; delimiter splitting (`aur`, `और`, `અને`, commas, `+`); intelligent multi-item boundary splitting without conjunctions; generic ambiguity vs exact brand matching; sanity limits (>25 kg/L, >100 pcs); missing quantity defaulting; emoji and punctuation resilience.
- **`billing.test.ts` (8 tests):** Integer half-up rounding (0.333 kg × 4500 = 1499 paise); Golden Order exact 18400 paise; Sugar & Chai exact 19000 paise; unresolved flag verification.
- **`server.test.ts` (12 tests):** Express healthcheck, product catalog retrieval, price updates, transaction creation, server-side recalculation, security tampering rejection, and transaction history retrieval.
- **`speech.test.ts` (3 tests):** Silence auto-restart recovery, interim speech buffering, continuous transcript preservation, and deduplicated multi-chunk ingestion.
- **`session.test.ts` (25 tests):** Multi-customer concurrent bill sessions, session switching, voice REMOVE intent ("Chini hata do", "cancel kar do"), post-checkout transaction persistence, and automatic workspace reset.

---

## 10. Database Persistence & Reset Instructions

### SQLite Database File Location
- Local: `data/vanikirana.db`
- Docker: `/app/data/vanikirana.db` (mapped to `vanikirana-data` volume)

### Resetting to Default Seed Prices
To reset all prices and clear transaction history:
```bash
rm -rf data/vanikirana.db data/vanikirana.db-wal data/vanikirana.db-shm
npm run server
```
On startup, `initDatabase()` will automatically re-create the schema and populate the 26 baseline demo products.

---

## 11. Demo Price Disclaimer

> **Demo Pricing Notice:**
> The catalog prices (e.g., Aata ₹42/kg, Refined Oil ₹160/kg, Britannia Biscuit ₹20/packet) are demo prices specified for hackathon evaluation and testing purposes. They do not represent real-time market prices or Manufacturer's Suggested Retail Prices (MRP). Shopkeepers can update any product's price anytime using the in-app "Prices" drawer.
