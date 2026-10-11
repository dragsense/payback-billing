import { describe, expect, it } from "vitest";
import { assertSerialCount, cleanSerialNumbers } from "../lib/serial-numbers";

describe("cleanSerialNumbers", () => {
  it("trims and drops blanks", () => {
    expect(cleanSerialNumbers([" A1 ", "", "  ", "B2"], "Phone")).toEqual([
      "A1",
      "B2",
    ]);
  });

  it("is empty for nothing", () => {
    expect(cleanSerialNumbers(null, "Phone")).toEqual([]);
    expect(cleanSerialNumbers(undefined, "Phone")).toEqual([]);
  });

  it("refuses the same number twice", () => {
    expect(() => cleanSerialNumbers(["A1", " A1"], "Phone")).toThrow(
      /"A1" is listed twice for "Phone"/,
    );
  });
});

describe("assertSerialCount", () => {
  it("accepts one serial number per unit", () => {
    expect(() => assertSerialCount(3, 3, "Phone")).not.toThrow();
    expect(() => assertSerialCount(3, "3.0000", "Phone")).not.toThrow();
  });

  it("refuses too few or too many", () => {
    expect(() => assertSerialCount(2, 3, "Phone")).toThrow(
      /give 3 serial number\(s\), one per unit \(got 2\)/,
    );
    expect(() => assertSerialCount(4, 3, "Phone")).toThrow(/got 4/);
  });

  it("refuses a part of a unit", () => {
    expect(() => assertSerialCount(1, 1.5, "Phone")).toThrow(/whole number/);
  });
});
