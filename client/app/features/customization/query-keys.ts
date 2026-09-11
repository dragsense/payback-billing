export const customizationKeys = {
  all: ["customization"] as const,
  detail: (businessId: string) =>
    [...customizationKeys.all, "detail", businessId] as const,
  bootstrap: () => [...customizationKeys.all, "portal-bootstrap"] as const,
};
