/** Keys for one reports page — `scope` keeps stock and sales apart. */
export const reportKeys = (scope: "inventory" | "sales" | "staff") => {
  const all = [`${scope}-reports`] as const;
  return {
    all,
    list: () => [...all, "list"] as const,
    report: (params: Record<string, unknown> = {}) =>
      [...all, "report", params] as const,
  };
};

export const inventoryReportKeys = reportKeys("inventory");
export const salesReportKeys = reportKeys("sales");
export const staffReportKeys = reportKeys("staff");
