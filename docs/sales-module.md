# Sales Module — How It Works

Written for: business owners, accountants and new staff who need to understand what each Sales screen does, when to use it, and how the pieces connect.

Running example used throughout: **Ali Traders** sells mobile phones and accessories in Lahore. Their client is **Bilal Electronics** (NTN 1234567-8).

---

## 1. The big picture

Sales is a short chain. You raise an **invoice**, the client **pays** it, and if something goes wrong you correct it with a **credit note**.

```
Invoice ──► Client Receipt (payment)
 (the bill,      (money arrives)
  taxes, FBR)
     │
     └──► Credit note: goods come back, or just a price correction
```

### Golden rules (apply everywhere)
1. **Balances and payment status are never typed in.** What a client owes, whether an invoice is unpaid, partly paid, paid or overdue — all are *calculated* from the money settled against it and its due date. They can never drift out of step.
2. **Drafts are editable, posted documents are not.** To fix a posted document you cancel it (which reverses its effects) and raise a new one.
3. **An invoice submitted to FBR is final.** It can no longer be edited, cancelled or deleted. Correct it with a **credit note** or **debit note** that refers to it.
4. **Hidden ≠ broken.** A switched-off section only disappears from the menu. Old data stays.

---

## 2. Sales settings (the switches)

Menu: **Sales → Sales settings** (admin only).

| Switch | What it turns on | Example |
|---|---|---|
| Client receipts | Receipts with allocation | One cheque from Bilal pays three invoices |
| Linked returns | Credit notes tied to an invoice | Customer returns 2 phones from invoice INV-102 |
| Credit control | Credit limit & payment terms checks | Bilal's limit is Rs 500,000; a bigger invoice is blocked |

---

## 3. Clients and Companies

### Client (the buyer)
Menu: **Sales → Clients**. A client is the person/business you sell to.

- **Name, phone, email, address**
- **NTN / CNIC** and **STRN** (optional) — printed on the invoice; a registered buyer shows NTN, an unregistered one CNIC.
- **Opening balance** (+ currency) — what the client already owed when you started using the system.
- **Credit limit** — the most the client may owe at once.
- **Payment terms (days)** — a new invoice's due date fills to invoice date + the terms.

### Company
Menu: **Sales → Companies**. The invoice is raised *to a company*; ledgers and aging are per client.

---

## 4. Products (price list)

Menu: **Sales → Products** (inventory off) or **Stock → Products** (inventory on).

A product has name, SKU, unit, sale price and — if stock is on — quantity tracking. *Example: "Samsung A15, SKU SA15, Rs 52,000".* Editing a price changes *future* documents only. A line on an invoice can also be plain free text, with no product behind it.

---

## 5. Invoice (Billing)

Menu: **Sales → Invoices**. This is the heart of the module.

**Types:** Sale Invoice, Credit Note, Debit Note.

**Document status:** `PENDING` (open), `CANCELLED`, `REFUNDED`, `FAILED`.
**Payment status** is *calculated*, not chosen: **Unpaid**, **Partly paid**, **Paid**, and **Overdue** (still owing, past the due date).

### What an invoice contains
- Client/company, invoice date, **due date** (auto-filled from payment terms), currency
- Lines: product (or free text), qty, unit price, sales tax rate
- Header taxes: **FED**, **further tax**, **extra tax**, **BED**, withholding, etc.
- Totals use one shared formula between the form, the server and the print.

### Actions
| Action | Meaning |
|---|---|
| Create | Raise the bill. If stock is on, **stock decreases now** (selling more than is in hand is blocked unless the business allows it). |
| Edit | Until it is submitted to FBR |
| **Pay** | Record a payment; the payment status follows from the amount settled |
| Print / Email | Invoice page; email to the client |
| **FBR / PRA submission** | Sends the digital invoice to the tax authority. **After FBR accepts it the invoice is locked.** |
| Duplicate | Copy as a new draft |
| Cancel / Delete | Reverses stock and ledger effect — not available once submitted to FBR |

### Credit control (if on)
Before saving, the system checks `client's current balance + this invoice ≤ credit limit`.

---

## 6. Client Receipt (money coming in)

Menu: **Sales → Client receipts** (switch: Client receipts).

A payment from a client that may be **allocated across several invoices** (or kept as an advance).

**Statuses:** `DRAFT → POSTED`, or `CANCELLED`.

- **Allocate:** choose which invoices this money settles. Each invoice's payment status then follows.
- **Withholding tax:** if the client deducts tax and pays the rest, record it — the invoice is settled and the tax shows as credit.
- **Cancel:** reverses the allocations; the invoices owe again.
- **Cash/bank account:** where the money landed.

*Example:* Bilal sends Rs 300,000 cheque #4521 into the HBL account. Allocate 200,000 to INV-101 and 100,000 to INV-102.

---

## 7. Sales Return / Credit Note

Menu: **Sales → Sales returns** (switch: Linked returns).

A credit note is tied to the **original invoice**. It comes in two kinds:

- **Goods come back.** Only the lines and quantities still returnable are offered. The goods go back into stock and the client is credited, with the tax adjusted.
- **No goods come back** — a price correction or a discount. Switch on *No goods are coming back*, give the amount (before tax) and whether sales tax applies. The client is credited and the tax adjusted; **no stock moves**.

The credit can be **applied** against another unpaid invoice of that client.

*Example:* Bilal returns 2 faulty phones from INV-101 — a goods credit note. Later Ali Traders agrees Rs 2,000 off INV-105 — a value-only credit note.

---

## 8. Receivables, Client Ledger, Aging

Menu: **Sales → Receivables**.

- **Aging:** one row per client showing what they owe by how overdue: Current, 1–30, 31–60, 61–90, 90+ days.
- **Client ledger:** opening balance → each invoice (debit) → each receipt/credit note (credit) → running balance.

---

## 9. Cash & Bank accounts

Menu: **Operations → Cash and bank**. Create accounts ("Cash in hand", "HBL Current"). Receipts and supplier payments can name an account. The **Book** shows opening balance, each movement and the closing balance — calculated, never typed.

---

## 10. Reports

Menu: **Sales → Sales reports**. Includes **Sales register**, **Output tax register** (sales tax charged, for filing), **Receipts register** and **Receivables aging**. Filter, export to Excel or print.

---

## 11. Print and Email

Invoice and Client receipt have **Print** (a clean printable page) and **Email** (sends the same page to the client). The buyer shows NTN / CNIC and STRN.

---

## 12. How everything is linked (cheat sheet)

| From | To | What carries over |
|---|---|---|
| Invoice | Receipt | Allocation reduces what is owed |
| Invoice | Credit note | Returnable quantities, or a value-only credit |
| Credit note | Another invoice | Credit applied |
| Receipt / Payment | Cash account | Appears in the account book |
| Invoice + receipts | Ledger & aging | Always computed live |

---

## 13. A day-in-the-life example

1. **Wed** — Raise **Invoice** INV-101 for 60 phones to Bilal. Stock −60. Submit to FBR. Email to Bilal. Due in 30 days.
2. **Day 25** — Bilal pays by cheque into HBL: **Receipt** RC-001, allocated to INV-101. It shows *Paid*.
3. **Day 30** — 2 phones faulty: **Sales return** against INV-101 → credit note, stock +2.
4. **Day 32** — Price correction on INV-101: a **value-only credit note** (the invoice itself is locked after FBR).
5. **Month-end** — Check **Receivables aging**, open Bilal's **ledger**, run the **Output tax register**.

---

## 14. Permissions

Each screen has its own permission (read/create/update/delete) per role, so a cashier can take receipts but not edit prices.
