/**
 * Seeded countries. Payback was Pakistan-only and kept country as free text on
 * the company; it becomes a catalogue here so provinces can hang off it.
 *
 * Only Pakistan is seeded, spelled exactly like this — `PROVINCES_BY_COUNTRY`
 * keys off the name and the tax authority matches the string. Everything else is
 * added from the Lookups page as it is needed.
 */
export const COUNTRIES = ["Pakistan"] as const;
