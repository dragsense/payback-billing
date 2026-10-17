/** Domain query keys for auth — session is global. */
export const authKeys = {
  all: ["auth"] as const,
  session: () => [...authKeys.all, "me"] as const,
  /**
   * Own two-factor settings — outside `all` on purpose, so signing out
   * (`clearAuthCache`) drops them with the rest of the user's data.
   */
  twoFactor: () => ["two-factor", "me"] as const,
};
