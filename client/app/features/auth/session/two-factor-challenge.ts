import type { ITwoFactorChallenge } from "@payback-billing/contracts";

const TWO_FACTOR_CHALLENGE_KEY = "auth_two_factor_challenge";

/**
 * The second step of a sign-in, carried from the login page to the
 * two-factor page. Only the challenge — never a code or a token.
 */
export function saveTwoFactorChallenge(challenge: ITwoFactorChallenge): void {
  if (typeof sessionStorage === "undefined") return;
  sessionStorage.setItem(TWO_FACTOR_CHALLENGE_KEY, JSON.stringify(challenge));
}

export function readTwoFactorChallenge(): ITwoFactorChallenge | null {
  if (typeof sessionStorage === "undefined") return null;
  const raw = sessionStorage.getItem(TWO_FACTOR_CHALLENGE_KEY);
  if (!raw) return null;
  try {
    const challenge = JSON.parse(raw) as ITwoFactorChallenge;
    if (!challenge.challengeId || Date.now() >= Date.parse(challenge.expiresAt)) {
      clearTwoFactorChallenge();
      return null;
    }
    return challenge;
  } catch {
    clearTwoFactorChallenge();
    return null;
  }
}

export function clearTwoFactorChallenge(): void {
  if (typeof sessionStorage !== "undefined") {
    sessionStorage.removeItem(TWO_FACTOR_CHALLENGE_KEY);
  }
}

/** A login answer that still owes the second step. */
export function isTwoFactorChallenge(
  result: unknown,
): result is ITwoFactorChallenge {
  return (
    typeof result === "object" &&
    result !== null &&
    "twoFactorRequired" in result &&
    (result as ITwoFactorChallenge).twoFactorRequired === true
  );
}
