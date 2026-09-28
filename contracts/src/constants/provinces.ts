/**
 * Pakistan's provinces and territories, copied verbatim from Payback's
 * `PROVINCES` constant — including the upper-case spelling and `FATA/PATA`,
 * because FBR matches the string exactly when an invoice is filed. Do not
 * "tidy" these.
 */
export const PAKISTAN_PROVINCES = [
  "AZAD JAMMU AND KASHMIR",
  "BALOCHISTAN",
  "CAPITAL TERRITORY",
  "GILGIT BALTISTAN",
  "KHYBER PAKHTUNKHWA",
  "PUNJAB",
  "SINDH",
  "FATA/PATA",
] as const;

/**
 * Which provinces are seeded under which country. Adding a country here is all
 * it takes for its provinces to seed and to show in the province picker.
 */
export const PROVINCES_BY_COUNTRY: Record<string, readonly string[]> = {
  Pakistan: PAKISTAN_PROVINCES,
};
