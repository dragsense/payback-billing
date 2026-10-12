/** Who a document is from, or to: the name and tax identity printed on it. */
export type TPrintParty = {
  name: string;
  address?: string | null;
  phone?: string | null;
  ntn?: string | null;
  strn?: string | null;
};

export type TPrintLine = {
  description: string;
  /** A second, smaller line under the description. */
  note?: string | null;
  quantity?: number | null;
  unitPrice?: number | null;
  amount: number;
};

/** A document as it is printed: the same layout for every kind. */
export type TPrintDocument = {
  /** What it is — "Quotation", "Purchase order". */
  kind: string;
  number: string;
  /** The document's own title, when it has one. */
  title?: string | null;
  currency: string;
  /** Who issued it. Left out, the heading carries the document alone. */
  from?: TPrintParty | null;
  /** The heading of the other party's block — "To", "Supplier", "Received from". */
  toLabel: string;
  to: TPrintParty;
  /** Dates, references and the like, as label and value. Blank values are dropped. */
  details: [string, string | null | undefined][];
  /** The heading of the first column — "Item", "Invoice". */
  lineLabel: string;
  /** Without them the quantity and unit price columns are left out. */
  showQuantities: boolean;
  lines: TPrintLine[];
  /** The figures under the lines, last one the total. Zero rows are dropped, bar the last. */
  totals: [string, number][];
  /** Free text under the totals, each with its heading. Blank ones are dropped. */
  sections: [string, string | null | undefined][];
};

export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const number = (value: number, places = 2) =>
  (Number(value) || 0).toLocaleString("en-US", {
    minimumFractionDigits: places,
    maximumFractionDigits: places,
  });

/** A quantity as typed: whole when it is whole, to two places otherwise. */
const quantity = (value: number) =>
  Number.isInteger(Number(value)) ? String(Number(value)) : number(value);

function party(heading: string, who: TPrintParty): string {
  const rows = [
    who.address,
    who.phone ? `Phone: ${who.phone}` : null,
    who.ntn ? `NTN / CNIC: ${who.ntn}` : null,
    who.strn ? `STRN: ${who.strn}` : null,
  ].filter(Boolean) as string[];
  return `<div class="party">
    <p class="label">${escapeHtml(heading)}</p>
    <p class="name">${escapeHtml(who.name)}</p>
    ${rows.map((row) => `<p>${escapeHtml(row)}</p>`).join("")}
  </div>`;
}

/**
 * One document as a page of `text/html`, laid out to be printed or saved as a
 * PDF from the browser. Everything on it is escaped: the text is whatever a
 * person typed.
 */
export function renderDocument(doc: TPrintDocument): string {
  const money = (value: number) =>
    `${escapeHtml(doc.currency)} ${number(value)}`;
  const details = doc.details.filter(([, value]) => value);
  const totals = doc.totals.filter(
    ([, value], index) => value !== 0 || index === doc.totals.length - 1,
  );
  const sections = doc.sections.filter(([, value]) => value?.trim());

  const head = `<th>${escapeHtml(doc.lineLabel)}</th>${
    doc.showQuantities ? `<th class="num">Qty</th><th class="num">Rate</th>` : ""
  }<th class="num">Amount</th>`;
  const body = doc.lines
    .map(
      (line) => `<tr>
        <td>${escapeHtml(line.description)}${
          line.note ? `<span class="note">${escapeHtml(line.note)}</span>` : ""
        }</td>${
          doc.showQuantities
            ? `<td class="num">${line.quantity == null ? "" : quantity(line.quantity)}</td>
        <td class="num">${line.unitPrice == null ? "" : number(line.unitPrice)}</td>`
            : ""
        }
        <td class="num">${number(line.amount)}</td>
      </tr>`,
    )
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(doc.kind)} ${escapeHtml(doc.number)}</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 32px; color: #111827; font: 13px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; }
  p { margin: 0; }
  header { display: flex; justify-content: space-between; gap: 24px; align-items: flex-start; }
  h1 { margin: 0; font-size: 22px; letter-spacing: .02em; }
  .number { font-size: 14px; color: #4b5563; }
  .title { margin-top: 4px; font-weight: 600; }
  .parties { display: flex; gap: 32px; margin: 24px 0 16px; }
  .party { flex: 1; }
  .label { font-size: 11px; text-transform: uppercase; letter-spacing: .06em; color: #6b7280; }
  .name { font-weight: 600; font-size: 14px; }
  .details { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 8px 24px; margin-bottom: 16px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { padding: 7px 8px; border-bottom: 1px solid #e5e7eb; text-align: start; vertical-align: top; }
  th { font-size: 11px; text-transform: uppercase; letter-spacing: .05em; color: #6b7280; border-bottom: 2px solid #d1d5db; }
  .num { text-align: end; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .note { display: block; font-size: 11px; color: #6b7280; }
  .totals { margin: 12px 0 0 auto; width: 280px; }
  .totals div { display: flex; justify-content: space-between; padding: 3px 8px; }
  .totals div:last-child { margin-top: 4px; padding-top: 7px; border-top: 2px solid #111827; font-weight: 700; font-size: 14px; }
  section { margin-top: 20px; }
  section p.text { white-space: pre-wrap; }
  .print { margin-bottom: 20px; }
  @media print { .print { display: none; } body { margin: 12mm; } }
</style>
</head>
<body>
<p class="print"><button onclick="window.print()">Print / save as PDF</button></p>
<header>
  <div>
    <h1>${escapeHtml(doc.kind)}</h1>
    <p class="number">${escapeHtml(doc.number)}</p>
    ${doc.title ? `<p class="title">${escapeHtml(doc.title)}</p>` : ""}
  </div>
  ${doc.from ? party("From", doc.from) : ""}
</header>
<div class="parties">${party(doc.toLabel, doc.to)}</div>
${
  details.length
    ? `<div class="details">${details
        .map(
          ([label, value]) =>
            `<div><p class="label">${escapeHtml(label)}</p><p>${escapeHtml(value)}</p></div>`,
        )
        .join("")}</div>`
    : ""
}
<table>
  <thead><tr>${head}</tr></thead>
  <tbody>${body}</tbody>
</table>
<div class="totals">${totals
    .map(
      ([label, value]) =>
        `<div><span>${escapeHtml(label)}</span><span class="num">${money(value)}</span></div>`,
    )
    .join("")}</div>
${sections
  .map(
    ([label, value]) =>
      `<section><p class="label">${escapeHtml(label)}</p><p class="text">${escapeHtml(value)}</p></section>`,
  )
  .join("")}
</body>
</html>`;
}
