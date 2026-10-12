# Purchase & Stock Module — How It Works

Written for: business owners, accountants and store staff who need to understand what each Purchasing/Stock screen does, when to use it, and how the pieces connect.

Running example: **Ali Traders** buys phones from the supplier **Star Imports** and keeps them in the shop.

---

## 1. The big picture

Purchasing and stock only exist when **Inventory** is switched on in **Stock → Inventory settings**. When it is off, the business only sees Sales and products behave as a plain price list.

```
Purchase bill ──► Supplier Payment
 (supplier's bill:   (we pay)
  adds stock, taxes,
  payable)
     │
     └──► Purchase Return (goods go back)
```

There is no purchase order and no separate goods receipt: **posting the purchase bill puts the goods into stock.** There is one stock location (the "Main" warehouse), so there is nothing to choose.

### Golden rules
1. **Stock is never typed.** Quantity in hand = the total of all stock movements (purchases, sales, returns, adjustments). The **Stock ledger** shows every movement.
2. **Draft is editable, Posted is final.** Fix a posted document by cancelling it (movements reverse) and raising a new one.
3. **What we owe is calculated** from bills, returns and payments — never stored. Whether a bill is unpaid, partly paid, paid or overdue follows from the payments set against it and its due date.

---

## 2. Inventory settings (the switches)

Menu: **Stock → Inventory settings**.

| Switch | Effect | Example |
|---|---|---|
| Inventory enabled | Unlocks all stock and purchasing screens | Turn on when you start tracking quantities |
| Selling more than in stock | **Block** (default) or warn when a sale asks for more than is in hand | Block to avoid overselling |

The standard sales tax rate and further tax rate used on new purchase lines are also set here.

---

## 3. Suppliers

Menu: **Purchasing → Suppliers**.

Fields: name, code, NTN/CNIC, **STRN** (optional), phone, email, address, opening balance, payment terms, and whether the supplier is **sales-tax registered**.

*Example:* "Star Imports, NTN 7654321-0, registered, terms 30 days."

---

## 4. Products

Menu: **Stock → Products**. Name, SKU, unit, sale price, cost price, tax rates, reorder level. The average cost is kept up to date from purchases.

---

## 5. Opening stock

Menu: **Stock → Opening stocks**. Enter what you already have when starting: product, quantity, unit cost. It posts a movement so stock in hand starts correct.

---

## 6. Purchase bill

Menu: **Purchasing → Purchases**.

The supplier's bill. Posting it creates the **payable** (what we owe), **adds stock** and records the **input tax**.

**Statuses:** `DRAFT → POSTED`, `CANCELLED`.

Fields:
- Supplier, supplier invoice no., date, **due date** (auto from terms), currency
- Lines: product, qty, unit cost, discount, sales tax rate
- Header taxes: **further tax**, **extra tax**, **FED**, and **sales tax withheld**

### What the goods cost
- From a **sales-tax registered** supplier the sales tax is claimed back as input tax, so a unit's cost is the **price excluding sales tax**.
- From an **unregistered** supplier the sales tax cannot be claimed: the **sales tax and the further tax are added to the cost**.

*Example:* 10 phones at Rs 100 with Rs 180 sales tax, further tax 4%. Registered supplier → cost Rs 100 each. Unregistered → (1,000 + 180 + 40) ÷ 10 = Rs 122 each.

| Action | Meaning |
|---|---|
| Create / Edit | Draft |
| Post | Payable created; stock added; input tax recorded |
| Cancel | Reverses payable and stock at the cost they came in at (blocked if paid) |
| Print | Printable page |

---

## 7. Purchase Return

Menu: **Purchasing → Purchase returns**. Goods sent back to a supplier, linked to the original bill; only returnable quantities are offered. Posting takes the stock out and reduces the payable.

---

## 8. Supplier Payments

Menu: **Purchasing → Supplier payments**. Paying a supplier, **allocated across several bills** (or kept as an advance): supplier, date, amount, method, cheque no., the **cash/bank account** it was paid from. Posting raises each bill's paid amount; cancelling reverses.

---

## 9. Payables aging & Supplier ledger

Menu: **Purchasing → Payables**.

- **Aging:** per supplier, what we owe by overdue buckets (Current, 1–30, 31–60, 61–90, 90+).
- **Ledger:** opening balance → bills → returns → payments → running balance.

---

## 10. Input Tax Register

Menu: **Purchasing → Input tax register**. Sales tax paid on purchases (claimable), with supplier NTN/STRN, invoice numbers and amounts — ready for the monthly sales-tax return.

---

## 11. Stock operations

- **Stock in hand** (Stock → Stock in hand): current quantity and value per product.
- **Stock ledger:** every movement — date, document, in/out, balance.
- **Stock adjustments:** fix a quantity with a reason (damaged, expired, theft, other). Posting writes the movement; cancelling reverses it.

---

## 12. Reports

Menu: **Purchasing / Stock → Reports**: stock in hand, stock ledger, low stock, purchase register, input tax register, payables aging and more. Filter, export to Excel or print.

---

## 13. How everything is linked (cheat sheet)

| From | To | What carries over |
|---|---|---|
| Purchase bill | Stock ledger | One movement per line, at the bill's cost |
| Purchase bill | Supplier payment | Allocation reduces what is owed |
| Purchase bill | Purchase return | Returnable quantities |
| Sale / Return / Adjustment / Opening stock | Stock ledger | One movement each |
| Payment | Cash account | Appears in the account book |
| Bills + returns + payments | Payables aging & ledger | Always computed live |

---

## 14. A day-in-the-life example

1. **Mon** — 60 phones arrive with the bill. Create the **Purchase bill** (60 × A15 @ 45,000) and **post** it: stock +60, payable created, input tax recorded.
2. **Next week** — 3 phones defective. **Purchase return** → stock −3, payable down.
3. **Day 28** — **Supplier payment** by HBL cheque, allocated to the bill. The bill shows *Paid*.
4. **Month-end** — Check **Payables aging**, run the **Input tax register**.

---

## 15. Permissions

Each screen has read/create/update/delete permission per role: a storekeeper can post adjustments, an accountant can post purchases and payments, only the owner changes Inventory settings.
