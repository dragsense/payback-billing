export const clientKeys = {
  all: ["clients"] as const,
  list: (params: Record<string, unknown> = {}) =>
    [...clientKeys.all, "list", params] as const,
  lists: () => [...clientKeys.all, "list"] as const,
  detail: (id: string) => [...clientKeys.all, "detail", id] as const,
  billingSummary: (id: string) =>
    [...clientKeys.all, "billing-summary", id] as const,
  companyProfileOptions: () =>
    [...clientKeys.all, "company-profile-options"] as const,
};
