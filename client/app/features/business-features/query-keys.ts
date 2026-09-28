export const businessFeatureKeys = {
  all: ["business-features"] as const,
  detail: (businessId: string) =>
    [...businessFeatureKeys.all, businessId] as const,
};
