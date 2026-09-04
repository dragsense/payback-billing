import type { IOtpChallenge } from "@payback-billing/contracts";

const OTP_CHALLENGE_KEY = "auth_otp_challenge";

export type OtpChallengeState = {
  challengeId: string;
  email: string;
  purpose?: string;
  expiresAt?: string;
};

export function saveOtpChallenge(
  challenge: IOtpChallenge,
  email: string,
): OtpChallengeState {
  const state: OtpChallengeState = {
    challengeId: challenge.challengeId,
    email,
    purpose: challenge.purpose,
    expiresAt: challenge.expiresAt,
  };
  if (typeof sessionStorage !== "undefined") {
    sessionStorage.setItem(OTP_CHALLENGE_KEY, JSON.stringify(state));
  }
  return state;
}

export function readOtpChallenge(): OtpChallengeState | null {
  if (typeof sessionStorage === "undefined") return null;
  const raw = sessionStorage.getItem(OTP_CHALLENGE_KEY);
  if (!raw) return null;
  try {
    const state = JSON.parse(raw) as OtpChallengeState;
    if (!state.challengeId) {
      clearOtpChallenge();
      return null;
    }
    if (state.expiresAt && Date.now() >= Date.parse(state.expiresAt)) {
      clearOtpChallenge();
      return null;
    }
    return state;
  } catch {
    clearOtpChallenge();
    return null;
  }
}

export function clearOtpChallenge(): void {
  if (typeof sessionStorage !== "undefined") {
    sessionStorage.removeItem(OTP_CHALLENGE_KEY);
  }
}
