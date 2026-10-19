import { EBillingType } from "@payback-billing/contracts";

/**
 * PRA (Punjab Revenue Authority) invoice model — "Technical Specification for
 * Data Sharing through Software Fiscal Device with PRA", v1.2, section 7, sent
 * the cloud way (section 7.2.2): one POST with the POS's bearer token. The
 * URLs live in the `taxAuthorities` config.
 */

/**
 * The link PRA asks to be printed as the invoice's QR code (spec, FAQ 4):
 * its verification page (`taxAuthorities.pra[environment].verifyUrl`) for that invoice.
 */
export const praVerifyLink = (verifyUrl: string, invoiceNumber: string) =>
  `${verifyUrl}?PRAInvNo=${encodeURIComponent(invoiceNumber)}`;

/** PRA `PaymentMode`. A billing does not record how it is paid, so: cash. */
const PRA_PAYMENT_MODE_CASH = 1;

/** PRA `InvoiceType`: 1 new, 2 debit, 3 credit (a return or cancellation). */
export function praInvoiceType(type: EBillingType | string | null): number {
  if (type === EBillingType.DEBIT_NOTE) return 2;
  if (type === EBillingType.CREDIT_NOTE) return 3;
  return 1;
}

/** PRA's `PCTCode` is eight characters, no punctuation: `0101.1000` → `01011000`. */
export function praPctCode(hsCode: string | null | undefined): string {
  const digits = (hsCode ?? "").replace(/[^0-9A-Za-z]/g, "");
  return (digits || "00000000").slice(0, 8).padEnd(8, "0");
}

export interface IPraItemInput {
  code: string;
  name: string;
  quantity: number;
  /** Quantity × unit price, in PKR — the value tax is charged on. */
  value: number;
}

export interface IPraInvoiceInput {
  posId: number;
  /** The business's own invoice number. */
  usin: string;
  /** `yyyy-MM-dd HH:mm:ss`, Pakistan time. */
  dateTime: string;
  type: EBillingType | string | null;
  buyerName: string | null;
  buyerPntn: string | null;
  buyerPhone: string | null;
  pctCode: string;
  /** Rates, each a percentage. */
  taxRate: number;
  furtherTaxRate: number;
  discountRate: number;
  items: IPraItemInput[];
}

const round = (value: number) => Number(value.toFixed(2));

/**
 * The invoice as PRA wants it. Every amount is worked out per item and the
 * invoice totals are the sums of the items, so the two can never disagree.
 *
 *  - `SaleValue`   the price tax is charged on, before tax and discount
 *  - `TaxCharged`  sales tax on it
 *  - `FurtherTax`  further tax on it
 *  - `Discount`    the discount, which comes off the item's total
 *  - `TotalAmount` what the item comes to
 */
export function buildPraInvoice(input: IPraInvoiceInput) {
  const invoiceType = praInvoiceType(input.type);

  const items = input.items.map((item) => {
    const saleValue = round(item.value);
    const taxCharged = round((saleValue * input.taxRate) / 100);
    const furtherTax = round((saleValue * input.furtherTaxRate) / 100);
    const gross = saleValue + taxCharged + furtherTax;
    const discount = round((gross * input.discountRate) / 100);
    return {
      ItemCode: item.code,
      ItemName: item.name,
      Quantity: item.quantity,
      PCTCode: input.pctCode,
      TaxRate: input.taxRate,
      SaleValue: saleValue,
      TotalAmount: round(gross - discount),
      TaxCharged: taxCharged,
      Discount: discount,
      FurtherTax: furtherTax,
      InvoiceType: invoiceType,
      RefUSIN: null,
    };
  });

  const sum = (pick: (item: (typeof items)[number]) => number) =>
    round(items.reduce((total, item) => total + pick(item), 0));

  return {
    InvoiceNumber: "",
    POSID: input.posId,
    USIN: input.usin,
    DateTime: input.dateTime,
    BuyerPNTN: input.buyerPntn,
    BuyerCNIC: null,
    BuyerName: input.buyerName,
    BuyerPhoneNumber: input.buyerPhone,
    TotalBillAmount: sum((item) => item.TotalAmount),
    TotalQuantity: sum((item) => item.Quantity),
    TotalSaleValue: sum((item) => item.SaleValue),
    TotalTaxCharged: sum((item) => item.TaxCharged),
    Discount: sum((item) => item.Discount),
    FurtherTax: sum((item) => item.FurtherTax),
    PaymentMode: PRA_PAYMENT_MODE_CASH,
    RefUSIN: null,
    InvoiceType: invoiceType,
    Items: items,
  };
}

/**
 * PRA's answer: `{ InvoiceNumber, Code, Response, Errors }`, code `100` on
 * success. The fiscal invoice number runs to twenty digits and PRA does not
 * always quote it, so it is read from the raw text — parsed as a number it
 * would lose its last digits.
 */
export function parsePraResponse(text: string): {
  ok: boolean;
  invoiceNumber: string | null;
  code: string | null;
  message: string | null;
} {
  const invoiceNumber =
    /"InvoiceNumber"\s*:\s*"?([0-9A-Za-z]+)"?/.exec(text)?.[1] ?? null;
  const code = /"Code"\s*:\s*"?(\d+)"?/.exec(text)?.[1] ?? null;
  let message: string | null = null;
  try {
    const body = JSON.parse(text) as { Response?: unknown; Errors?: unknown };
    message =
      [body.Response, body.Errors]
        .filter(Boolean)
        .map((part) => (typeof part === "string" ? part : JSON.stringify(part)))
        .join(" — ") || null;
  } catch {
    message = text.trim() || null;
  }
  return {
    ok: code === "100" && Boolean(invoiceNumber),
    invoiceNumber,
    code,
    message,
  };
}
