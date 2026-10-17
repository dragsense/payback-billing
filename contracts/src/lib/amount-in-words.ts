const ONES = [
  "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
  "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
  "Seventeen", "Eighteen", "Nineteen",
];
const TENS = [
  "", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty",
  "Ninety",
];
const SCALES = ["", "Thousand", "Million", "Billion", "Trillion"];

/** Main and fractional unit names per currency; others fall back to the code. */
const CURRENCY_UNITS: Record<string, [string, string]> = {
  PKR: ["Rupees", "Paisa"],
  INR: ["Rupees", "Paise"],
  USD: ["Dollars", "Cents"],
  EUR: ["Euros", "Cents"],
  GBP: ["Pounds", "Pence"],
  AED: ["Dirhams", "Fils"],
  SAR: ["Riyals", "Halalas"],
};

/** 0–999 in words. */
const hundreds = (n: number): string => {
  const parts: string[] = [];
  if (n >= 100) parts.push(`${ONES[Math.floor(n / 100)]} Hundred`);
  const rest = n % 100;
  if (rest >= 20) {
    parts.push(rest % 10 ? `${TENS[Math.floor(rest / 10)]}-${ONES[rest % 10]}` : TENS[Math.floor(rest / 10)]);
  } else if (rest) {
    parts.push(ONES[rest]);
  }
  return parts.join(" ");
};

/** A whole number in words, e.g. 1250 → "One Thousand Two Hundred Fifty". */
export const integerToWords = (value: number): string => {
  let n = Math.floor(Math.abs(value));
  if (n === 0) return "Zero";
  const parts: string[] = [];
  for (let scale = 0; n > 0 && scale < SCALES.length; scale++) {
    const chunk = n % 1000;
    if (chunk) parts.unshift([hundreds(chunk), SCALES[scale]].filter(Boolean).join(" "));
    n = Math.floor(n / 1000);
  }
  return parts.join(" ");
};

/**
 * An amount in words for invoices, rounded to two decimals:
 * 123.90 PKR → "One Hundred Twenty-Three Rupees and Ninety Paisa Only".
 */
export const amountInWords = (
  value: number,
  currency?: string | null,
): string => {
  const cents = Math.round(Math.abs(Number(value) || 0) * 100);
  const whole = Math.floor(cents / 100);
  const fraction = cents % 100;
  const code = (currency ?? "").toUpperCase();
  const [main, sub] = CURRENCY_UNITS[code] ?? [code, "Cents"];
  const words = [integerToWords(whole), main].filter(Boolean).join(" ");
  const fractionWords = fraction ? ` and ${integerToWords(fraction)} ${sub}` : "";
  return `${value < 0 ? "Minus " : ""}${words}${fractionWords} Only`;
};
