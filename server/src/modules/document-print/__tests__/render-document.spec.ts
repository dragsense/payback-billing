import { describe, expect, it } from "vitest";
import { renderDocument, type TPrintDocument } from "../lib/render-document";

const doc = (over: Partial<TPrintDocument> = {}): TPrintDocument => ({
  kind: "Quotation",
  number: "QT-00001",
  currency: "PKR",
  toLabel: "To",
  to: { name: "Acme Traders", ntn: "1234567-8" },
  details: [
    ["Date", "5 May 2026"],
    ["Valid until", null],
  ],
  lineLabel: "Item",
  showQuantities: true,
  lines: [{ description: "Widget", quantity: 2, unitPrice: 500, amount: 1000 }],
  totals: [
    ["Subtotal", 1000],
    ["Taxes", 0],
    ["Total", 1000],
  ],
  sections: [
    ["Terms", "Payment in 30 days"],
    ["Notes", "  "],
  ],
  ...over,
});

describe("printed document", () => {
  it("carries the kind, the number and both parties", () => {
    const html = renderDocument(
      doc({ from: { name: "My Business", strn: "STRN-1" } }),
    );
    expect(html).toContain("<h1>Quotation</h1>");
    expect(html).toContain("QT-00001");
    expect(html).toContain("My Business");
    expect(html).toContain("STRN: STRN-1");
    expect(html).toContain("Acme Traders");
    expect(html).toContain("NTN / CNIC: 1234567-8");
  });

  it("drops details, totals and sections that have nothing in them", () => {
    const html = renderDocument(doc());
    expect(html).toContain("5 May 2026");
    expect(html).not.toContain("Valid until");
    expect(html).not.toContain("Taxes");
    expect(html).toContain("Payment in 30 days");
    expect(html).not.toContain(">Notes<");
  });

  it("always prints the total, even at zero", () => {
    const html = renderDocument(doc({ totals: [["Total", 0]] }));
    expect(html).toContain("<span>Total</span>");
    expect(html).toContain("PKR 0.00");
  });

  it("leaves out the quantity columns for a list of amounts", () => {
    const html = renderDocument(
      doc({
        lineLabel: "Invoice",
        showQuantities: false,
        lines: [{ description: "INV-1", amount: 250 }],
      }),
    );
    expect(html).not.toContain(">Qty<");
    expect(html).toContain("250.00");
  });

  it("escapes what a person typed", () => {
    const html = renderDocument(
      doc({
        to: { name: `<script>alert("x")</script>` },
        lines: [{ description: "A & B <b>", amount: 1 }],
      }),
    );
    expect(html).not.toContain("<script>alert");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("A &amp; B &lt;b&gt;");
  });
});
