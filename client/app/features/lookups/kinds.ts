export type LookupKind =
  | "hs-codes"
  | "rates"
  | "item-nos"
  | "sros"
  | "uoms";

export const LOOKUP_TABS: {
  kind: LookupKind;
  label: string;
  valueLabel: string;
}[] = [
  { kind: "hs-codes", label: "HS codes", valueLabel: "HS code" },
  { kind: "rates", label: "Rates", valueLabel: "Rate" },
  { kind: "item-nos", label: "Item nos", valueLabel: "Item no" },
  { kind: "sros", label: "SROs", valueLabel: "SRO" },
  { kind: "uoms", label: "UOMs", valueLabel: "UOM" },
];

export function lookupTabMeta(kind: string) {
  return LOOKUP_TABS.find((t) => t.kind === kind) ?? LOOKUP_TABS[0]!;
}
