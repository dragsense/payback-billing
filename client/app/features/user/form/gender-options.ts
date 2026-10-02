import { EUserGender } from "@payback-billing/contracts";
import type { TranslationKey } from "~/locales";

/** Translated gender select options — the enum values themselves are lowercase. */
export function genderOptions(t: (key: TranslationKey) => string) {
  return Object.values(EUserGender).map((value) => ({
    value,
    label: t(`common.gender.${value}` as TranslationKey),
  }));
}
