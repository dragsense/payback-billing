import { BadRequestException } from "@nestjs/common";
import { dec, type TDecimalInput } from "../../inventory-movements/lib/stock-math";

/**
 * The serial numbers typed on a line, cleaned: trimmed, blanks dropped.
 * Refuses the same number twice — two units cannot share one.
 */
export function cleanSerialNumbers(
  serials: string[] | null | undefined,
  productName: string,
): string[] {
  const cleaned = (serials ?? []).map((serial) => serial.trim()).filter(Boolean);
  const seen = new Set<string>();
  for (const serial of cleaned) {
    if (seen.has(serial)) {
      throw new BadRequestException(
        `Serial number "${serial}" is listed twice for "${productName}"`,
      );
    }
    seen.add(serial);
  }
  return cleaned;
}

/**
 * A serial-tracked product is counted in whole units, each with its own
 * number — so a line needs exactly one serial number per unit.
 */
export function assertSerialCount(
  count: number,
  quantity: TDecimalInput,
  productName: string,
): void {
  const units = dec(quantity);
  if (!units.isInteger()) {
    throw new BadRequestException(
      `"${productName}" is tracked by serial number — its quantity must be a whole number of units`,
    );
  }
  if (!units.eq(count)) {
    throw new BadRequestException(
      `"${productName}" is tracked by serial number — give ${units.toString()} serial number(s), one per unit (got ${count})`,
    );
  }
}
