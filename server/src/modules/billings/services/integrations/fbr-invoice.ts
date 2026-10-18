/**
 * FBR Digital Invoicing invoice model — the payload and the reading of FBR's
 * answer, as Payback's `fbr-invoice.service.ts` had them. Sent with the
 * business's bearer token; the URLs live in the `taxAuthorities` config.
 */

/** A seller or buyer as FBR wants it named. */
export interface IFbrParty {
  ntn: string;
  businessName: string;
  province: string;
  address: string;
  isRegistered: boolean;
}

export interface IFbrItemInput {
  description: string;
  quantity: number;
  /** Quantity × unit price, in PKR — the value every rate is charged on. */
  value: number;
}

export interface IFbrInvoiceInput {
  /** The billing's type: "Sale Invoice", "Debit Note", … */
  invoiceType: string;
  /** `yyyy-MM-dd`, Pakistan time. */
  invoiceDate: string;
  seller: IFbrParty;
  buyer: IFbrParty;
  invoiceRefNo: string;
  /** The sale type's scenario serial, from the sale types catalogue. */
  scenarioId: string;
  hsCode: string | null;
  uoM: string | null;
  saleType: string | null;
  sroNo: string | null;
  itemNo: string | null;
  /** Rates, each a percentage. */
  salesTaxRate: number;
  /** When above zero it takes the place of sales tax. */
  fedPayableRate: number;
  extraTaxRate: number;
  furtherTaxRate: number;
  withholdingRate: number;
  discountRate: number;
  items: IFbrItemInput[];
}

/**
 * The invoice as FBR wants it. Every rate is a percentage of the item's own
 * value.
 *
 * FED payable replaces sales tax when it is set: the amount moves to
 * `fedPayable` and `salesTaxApplicable` goes to zero, but `rate` still reports
 * the sales tax rate, which is what FBR expects.
 */
export function buildFbrInvoice(input: IFbrInvoiceInput) {
  const usesFed = input.fedPayableRate > 0;
  const appliedTaxRate = usesFed ? input.fedPayableRate : input.salesTaxRate;

  return {
    invoiceType: input.invoiceType,
    invoiceDate: input.invoiceDate,
    sellerNTNCNIC: input.seller.ntn,
    sellerBusinessName: input.seller.businessName,
    sellerProvince: input.seller.province,
    sellerAddress: input.seller.address,
    buyerNTNCNIC: input.buyer.ntn,
    buyerBusinessName: input.buyer.businessName,
    buyerProvince: input.buyer.province,
    buyerAddress: input.buyer.address,
    buyerRegistrationType: input.buyer.isRegistered
      ? "Registered"
      : "Unregistered",
    invoiceRefNo: input.invoiceRefNo,
    scenarioId: input.scenarioId,
    items: input.items.map((item) => {
      const value = item.value;
      const pct = (percent: number) =>
        Number(((value * percent) / 100).toFixed(2));
      const appliedTaxAmount = pct(appliedTaxRate);

      return {
        hsCode: input.hsCode || "0000.0000",
        productDescription: item.description,
        rate: input.salesTaxRate > 0 ? `${input.salesTaxRate}%` : "0%",
        uoM: input.uoM ?? "",
        quantity: item.quantity,
        totalValues: value,
        valueSalesExcludingST: value,
        // Only 3rd Schedule goods are taxed on a retail price; FBR prints
        // this field on the invoice, so it is 0 otherwise.
        fixedNotifiedValueOrRetailPrice:
          input.saleType === "3rd Schedule Goods" ? value : 0,
        salesTaxApplicable: usesFed ? 0 : appliedTaxAmount,
        // Withheld from the applied tax amount, not from the item value.
        salesTaxWithheldAtSource: Number(
          ((appliedTaxAmount * input.withholdingRate) / 100).toFixed(2),
        ),
        extraTax: String(pct(input.extraTaxRate)),
        furtherTax: pct(input.furtherTaxRate),
        sroScheduleNo: input.sroNo ?? "",
        fedPayable: usesFed ? appliedTaxAmount : 0,
        // The discount percentage as the amount it comes to on this item.
        discount: pct(input.discountRate),
        saleType: input.saleType ?? "",
        sroItemSerialNo: input.itemNo ?? "",
      };
    }),
  };
}

/**
 * FBR's answer: `{ validationResponse: { status, statusCode, invoiceStatuses } }`,
 * status code `00` on success, one invoice number per item filed.
 */
export function parseFbrResponse(text: string): {
  ok: boolean;
  invoiceNumbers: string[];
  /** FBR's own verdict, for the failure message and the history. */
  validation: unknown;
} {
  let body: {
    validationResponse?: {
      status?: string;
      statusCode?: string;
      invoiceStatuses?: { invoiceNo?: string }[];
    };
  } | null = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    return { ok: false, invoiceNumbers: [], validation: text };
  }

  const validation = body?.validationResponse;
  const ok = validation?.status !== "Invalid" && validation?.statusCode === "00";
  const invoiceNumbers = (validation?.invoiceStatuses ?? [])
    .map((row) => row.invoiceNo)
    .filter((no): no is string => Boolean(no));
  return { ok, invoiceNumbers, validation: validation ?? body };
}
