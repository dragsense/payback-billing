import { EDataImportFieldType } from "@payback-billing/contracts";
import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { coerce, errorMessage, suggestMapping } from "../lib/coerce";
import { assertImportFile, readSheet } from "../lib/sheet";

const { NUMBER, DATE, BOOLEAN } = EDataImportFieldType;

async function workbook(rows: unknown[][]): Promise<Buffer> {
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet("Sheet1");
  for (const row of rows) sheet.addRow(row);
  return Buffer.from(await book.xlsx.writeBuffer());
}

const upload = (name: string, buffer: Buffer) =>
  ({ originalname: name, size: buffer.length, buffer }) as Express.Multer.File;

describe("readSheet", () => {
  it("takes the first filled row as headings and skips blank rows", async () => {
    const buffer = await workbook([
      [],
      ["Name", "SKU", "Price"],
      ["Rice", "R-1", 1650],
      [],
      ["Sugar", null, "1,200.50"],
    ]);
    const sheet = await readSheet(buffer, "products.xlsx");

    expect(sheet.columns.map((column) => column.name)).toEqual([
      "Name",
      "SKU",
      "Price",
    ]);
    expect(sheet.rows.map((row) => row.rowNumber)).toEqual([3, 5]);
    expect(sheet.rows[1].cells[sheet.columns[2].index]).toBe("1,200.50");
  });

  it("finds the headings under a note, and tells same-named columns apart", async () => {
    const buffer = await workbook([
      ["Note: fill every row"],
      ["Note: fill every row", "v2"],
      ["Name", "Rate", "Rate", "Total"],
      ["Rice", 5, 17, 100],
    ]);
    const sheet = await readSheet(buffer, "invoices.xlsx");

    expect(sheet.columns.map((column) => column.name)).toEqual([
      "Name",
      "Rate",
      "Rate (2)",
      "Total",
    ]);
    expect(sheet.rows.map((row) => row.rowNumber)).toEqual([4]);
  });

  it("reads a CSV", async () => {
    const sheet = await readSheet(
      Buffer.from("name,email\nAhmed,ahmed@example.com\n"),
      "clients.csv",
    );
    expect(sheet.columns.map((column) => column.name)).toEqual(["name", "email"]);
    expect(sheet.rows).toHaveLength(1);
  });

  it("refuses a file that is not a workbook", async () => {
    await expect(
      readSheet(Buffer.from("not a workbook"), "x.xlsx"),
    ).rejects.toThrow(/could not be read/);
  });
});

describe("assertImportFile", () => {
  it("refuses a wrong extension, an empty file and a renamed file", async () => {
    const real = await workbook([["a"]]);
    expect(() => assertImportFile(upload("a.pdf", real))).toThrow(/Invalid file type/);
    expect(() => assertImportFile(upload("a.xlsx", Buffer.alloc(0)))).toThrow(/empty/);
    expect(() =>
      assertImportFile(upload("a.xlsx", Buffer.from("plain text"))),
    ).toThrow(/not a valid Excel/);
    expect(() => assertImportFile(upload("a.csv", real), ["xlsx"])).toThrow(
      /Invalid file type/,
    );
    expect(() => assertImportFile(upload("a.XLSX", real))).not.toThrow();
  });
});

describe("coerce", () => {
  const field = (type?: EDataImportFieldType) => ({ key: "x", label: "X", type });

  it("reads numbers through their dressing", () => {
    expect(coerce(field(NUMBER), "1,250.50")).toBe(1250.5);
    expect(coerce(field(NUMBER), "Rs 1250")).toBe(1250);
    expect(coerce(field(NUMBER), "17%")).toBe(17);
    expect(coerce(field(NUMBER), "")).toBeNull();
    expect(() => coerce(field(NUMBER), "abc")).toThrow(/must be a number/);
  });

  it("reads dates day-first, from serials and from ISO text", () => {
    expect((coerce(field(DATE), "31/12/2025") as Date).toISOString()).toMatch(
      /^2025-12-31/,
    );
    expect((coerce(field(DATE), 46022) as Date).toISOString()).toMatch(
      /^2025-12-31/,
    );
    expect((coerce(field(DATE), "2026-01-15") as Date).getUTCFullYear()).toBe(2026);
    expect(() => coerce(field(DATE), "soon")).toThrow(/must be a date/);
  });

  it("reads yes/no and keeps text as text", () => {
    expect(coerce(field(BOOLEAN), "Yes")).toBe(true);
    expect(coerce(field(BOOLEAN), "inactive")).toBe(false);
    expect(() => coerce(field(BOOLEAN), "maybe")).toThrow(/yes or no/);
    expect(coerce(field(), 12345)).toBe("12345");
    expect(coerce(field(), "  ")).toBeNull();
  });
});

describe("suggestMapping", () => {
  it("matches headings by key, label and alias, each heading once", () => {
    const mapping = suggestMapping(
      [
        { key: "name", label: "Name", aliases: ["product name"] },
        { key: "unitPrice", label: "Unit price", aliases: ["price"] },
        { key: "sku", label: "SKU" },
      ],
      ["Product Name", "PRICE", "Colour"],
    );
    expect(mapping).toEqual({
      name: "Product Name",
      unitPrice: "PRICE",
      sku: null,
    });
  });
});

describe("errorMessage", () => {
  it("names the fields of a validation error", () => {
    expect(
      errorMessage({ issues: [{ path: ["email"], message: "Invalid email" }] }),
    ).toBe("email: Invalid email");
  });
});
