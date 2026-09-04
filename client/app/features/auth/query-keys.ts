/** Domain query keys for auth — session is global. */
export const authKeys = {
  all: ["auth"] as const,
  session: () => [...authKeys.all, "me"] as const,
};
