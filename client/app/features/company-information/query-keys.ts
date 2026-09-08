export const companyInformationKeys = {
  all: ["company-information"] as const,
  byUser: (userId: string) =>
    [...companyInformationKeys.all, "user", userId] as const,
  profilesByUser: (userId: string) =>
    [...companyInformationKeys.all, "user", userId, "profiles"] as const,
};
