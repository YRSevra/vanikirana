# VaniKirana 2.0 — 3-Minute Video Demo Script
> **Hackathon:** Scaler × Wispr Flow — Build for Bharat (Round 2)<br/>
> **Theme:** Livelihoods and Small Business<br/>
> **Maximum Duration:** 3:00 minutes (180 seconds)<br/>
> **Presenter:** Lead Engineer / Founder

---

## Video Outline & Timestamp Tracker

| Time | Segment | Visual / Action on Screen | Voiceover / Talking Points |
|---|---|---|---|
| **0:00 – 0:25** | The Problem | Front of kirana shop, quick counter view | Small kirana store reality: fast queues, complex dialects, mental math |
| **0:25 – 1:05** | Live Voice Billing & Trust Lock | Billing Tab, mic activation, speech parsing | Hindi/English voice order, multi-item separation, zero silent errors |
| **1:05 – 1:25** | Barcode Scanner & Multi-Customer | Barcode modal, camera scan, Customer #2 tab | Scanning packaged goods and handling concurrent customer carts |
| **1:25 – 1:45** | Checkout & Automatic Stock Deduction | Click "Confirm & Save", open Inventory Tab | Stock deducts atomically in SQLite; workspace resets for next customer |
| **1:45 – 2:15** | Stock In (Purchases) & Reorder List | Stock In tab & Reorder tab | Receiving new goods, weighted cost basis, low-stock threshold alerts |
| **2:15 – 2:45** | Expenses & Genuine Kirana P&L | Expenses tab & Analytics tab | Tracking operating costs; Gross Profit vs Net Profit (Sales - COGS - Expenses) |
| **2:45 – 3:00** | Closing & Vision | Shree Ganesh Kirana branding & GitHub | Making every Indian Kirana shop smarter and digitally empowered |

---

## Full Word-for-Word Voiceover Script

### [0:00 – 0:25] The Problem (25 seconds)
**[Visual: Open browser at http://localhost:8080 showing the VaniKirana 2.0 dashboard for Shree Ganesh Kirana]**

> "Across India, over 12 million neighborhood Kirana stores power daily life. But during rush hours, shopkeepers are trapped juggling weighing scales, mental arithmetic, and multi-dialect customers.
>
> Traditional POS keyboards slow them down, and tracking revenue in their head creates a dangerous illusion of profit—forgetting the actual purchase cost of goods and shop expenses.
>
> Meet **VaniKirana 2.0**—the voice-first Smart Kirana Business Management System built for Bharat."

---

### [0:25 – 1:05] Live Voice Billing & Trust Lock (40 seconds)
**[Visual: Click on the microphone button on the Billing tab. Speak clearly into the microphone in natural Hindi/Hinglish.]**

> **Spoken to App:** *"Do kilo Aata, ek packet Britannia biscuit aur ek packet Maggi."*

**[Visual: Watch 3 distinct line items instantly populate with quantities, base units, and prices in integer paise.]**

> "Notice three things:
> First, continuous multi-item speech is automatically separated without manual keystrokes.
> Second, our Trust-Lock ensures zero silent guessing—ambiguous items or units are flagged immediately.
> And third, all calculations are performed with pure integer paise precision—zero floating-point errors.
>
> We can also read the entire bill aloud in Hindi, Gujarati, or Indian English with a single tap."

---

### [1:05 – 1:25] Barcode Scanner & Concurrent Customer Queues (20 seconds)
**[Visual: Click "Scan" in the header to open the Barcode Scanner. Click a demo chip or point camera at a barcode.]**

> "For packaged FMCG goods, VaniKirana features a native camera scanner and instant support for USB and Bluetooth laser scanners.
>
> When rush hour strikes, tap **+ New Customer** to hold Customer #1's cart and serve Customer #2 immediately without losing context."

---

### [1:25 – 1:45] Checkout & Atomic Stock Deduction (20 seconds)
**[Visual: Click "Confirm & Save Bill". Observe the success banner and automatic workspace clear. Switch to "Inventory" tab.]**

> "When we click *Confirm & Save Bill*, the bill is permanently stored in SQLite, and an A4 invoice or 80mm thermal receipt is generated.
>
> Instantly, the workspace resets cleanly for the next customer.
>
> More importantly—look at the **Inventory** tab: Aata, Biscuit, and Maggi stocks were automatically and atomically deducted in the database with an immutable stock movement audit trail."

---

### [1:45 – 2:15] Stock In (Purchases) & Smart Reorder List (30 seconds)
**[Visual: Switch to "Stock In" tab, then to "Reorder" tab.]**

> "When a delivery arrives, the shopkeeper opens **Stock In**. Enter 50 packets of Maggi from Nestle Distributor at ₹11.50. Upon saving, stock increases and the weighted average purchase cost is updated.
>
> And no more guessing what to order from the mandi or distributor. Our **Smart Reorder List** automatically flags products at or below their safety threshold, calculates suggested order quantities, and lets the shopkeeper order stock with one click."

---

### [2:15 – 2:45] Expenses & Real Kirana P&L (30 seconds)
**[Visual: Switch to "Expenses" tab, show electricity bill entry, then switch to "Analytics & P&L" tab.]**

> "Kirana stores have real operating costs: rent, electricity, transport, packaging. In **Expenses**, shopkeepers record daily operating expenses in seconds.
>
> Now, look at our **Monthly Analytics**:
> VaniKirana doesn't pretend cash-in-hand is profit.
>
> **Gross Profit** is strictly Sales Revenue minus Cost of Goods Sold.
> **Net Profit** subtracts operating expenses.
>
> Shopkeepers see their true margins, total inventory asset value, best-sellers, and can download audit-ready CSV reports instantly."

---

### [2:45 – 3:00] Closing & Vision (15 seconds)
**[Visual: Show VaniKirana header with Shree Ganesh Kirana branding, multi-customer tabs, and responsive UI.]**

> "VaniKirana bridges the gap between traditional Indian commerce and modern digital management—fast, voice-first, and built for real livelihoods.
>
> Thank you! Visit our public GitHub repository to test the live code."

---

## Recording Checklist for Presenter

- [ ] Chrome running at `http://localhost:8080`.
- [ ] Microphone granted permission and tested with speech.
- [ ] Sample products seeded in database.
- [ ] Screen resolution set to 1920×1080 (16:9).
- [ ] Audio input clean with minimal background noise.
- [ ] Total recording time strictly within 2:50 – 3:00 minutes.
