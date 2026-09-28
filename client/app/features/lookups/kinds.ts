import type { TranslationKey } from "~/locales";

export type LookupKind =
  | "hs-codes"
  | "rates"
  | "item-nos"
  | "sros"
  | "uoms"
  | "sale-types"
  | "countries"
  | "provinces";

export const LOOKUP_TABS: {
  kind: LookupKind;
  labelKey: TranslationKey;
  valueLabelKey: TranslationKey;
}[] = [
  { kind: "hs-codes", labelKey: "lookups.kinds.hsCodes", valueLabelKey: "lookups.kindValues.hsCode" },
  { kind: "rates", labelKey: "lookups.kinds.rates", valueLabelKey: "lookups.kindValues.rate" },
  { kind: "item-nos", labelKey: "lookups.kinds.itemNos", valueLabelKey: "lookups.kindValues.itemNo" },
  { kind: "sros", labelKey: "lookups.kinds.sros", valueLabelKey: "lookups.kindValues.sro" },
  { kind: "uoms", labelKey: "lookups.kinds.uoms", valueLabelKey: "lookups.kindValues.uom" },
  { kind: "sale-types", labelKey: "lookups.kinds.saleTypes", valueLabelKey: "lookups.kindValues.saleType" },
  { kind: "countries", labelKey: "lookups.kinds.countries", valueLabelKey: "lookups.kindValues.country" },
  { kind: "provinces", labelKey: "lookups.kinds.provinces", valueLabelKey: "lookups.kindValues.province" },
];

export function lookupTabMeta(kind: string) {
  return LOOKUP_TABS.find((t) => t.kind === kind) ?? LOOKUP_TABS[0]!;
}
