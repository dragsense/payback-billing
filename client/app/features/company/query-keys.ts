export const companyKeys = {
  all: ["companies"] as const,
  list: (params: Record<string, unknown>) =>
    [...companyKeys.all, "list", params] as const,
  lists: () => [...companyKeys.all, "list"] as const,
  detail: (id: string) => [...companyKeys.all, "detail", id] as const,
};
