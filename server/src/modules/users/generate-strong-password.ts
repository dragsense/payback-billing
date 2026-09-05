import { randomInt } from "node:crypto";

/** Payback-style strong password (avoids ambiguous chars). */
export function generateStrongPassword(length = 12): string {
  const alpha = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz";
  const numeric = "23456789";
  const special = "!@#$%^&*";
  const all = alpha + numeric + special;

  const picks = [
    alpha[randomInt(alpha.length)]!,
    numeric[randomInt(numeric.length)]!,
    special[randomInt(special.length)]!,
  ];

  for (let i = picks.length; i < length; i++) {
    picks.push(all[randomInt(all.length)]!);
  }

  for (let i = picks.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [picks[i], picks[j]] = [picks[j]!, picks[i]!];
  }

  return picks.join("");
}
