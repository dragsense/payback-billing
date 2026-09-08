import { useEffect } from "react";
import type {
  IClientSubscription,
  ICompanyInformation,
  IPaginatedResponse,
} from "@payback-billing/contracts";
import { useI18n } from "~/hooks";
import { useOp, type QueryOpComponentProps } from "~/ops";
import type { IClientBillingSummary } from "../api";
import { ClientDetailNav } from "./client-detail-nav";
import { ClientDetailSidebar } from "./client-detail-sidebar";
import { BillingSection } from "./sections/billing-section";
import { CompanyInformationSection } from "./sections/company-information-section";
import { SubscriptionsSection } from "./sections/subscriptions-section";
import type { ClientDetailRow } from "./types";

export function ClientDetail({
  data,
  isPending,
  isError,
  error,
  store,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const assign = useOp(store, "assignClientSubscription");
  const cancel = useOp(store, "cancelClientSubscription");
  const suspend = useOp(store, "suspendClientSubscription");
  const expire = useOp(store, "expireClientSubscription");
  const subsOp = useOp(store, "listClientSubscriptionsForClient");
  const billingSummaryOp = useOp(store, "getClientBillingSummary");
  const companyInfoOp = useOp(store, "getCompanyInformationForUser");
  const companyProfilesOp = useOp(store, "getCompanyProfilesForUser");
  const editCompany = useOp(store, "updateClientCompany");

  const client = data as ClientDetailRow | null | undefined;

  useEffect(() => {
    if (client?.userId && companyInfoOp.kind === "query") {
      companyInfoOp.setParams({ userId: client.userId });
    }
    if (client?.userId && companyProfilesOp.kind === "query") {
      companyProfilesOp.setParams({ userId: client.userId });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client?.userId]);

  if (
    assign.kind !== "mutation" ||
    cancel.kind !== "mutation" ||
    suspend.kind !== "mutation" ||
    expire.kind !== "mutation"
  ) {
    return null;
  }

  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("clients.detail.loadFailed")
        : null;

  const subsPage =
    subsOp.kind === "query"
      ? (subsOp.data as IPaginatedResponse<IClientSubscription> | undefined)
      : undefined;
  const subscriptions = subsPage?.data ?? [];

  const billingSummary =
    billingSummaryOp.kind === "query"
      ? (billingSummaryOp.data as IClientBillingSummary | null | undefined)
      : undefined;

  const companyProfiles =
    companyProfilesOp.kind === "query" && Array.isArray(companyProfilesOp.data)
      ? (companyProfilesOp.data as ICompanyInformation[])
      : [];

  if (isPending && !client) {
    return (
      <p className="text-sm text-muted-foreground">
        {t("clients.detail.loading")}
      </p>
    );
  }

  if (errorMessage || !client) {
    return (
      <p className="text-sm text-destructive">
        {errorMessage ?? t("clients.notFound")}
      </p>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(16rem,20rem)_minmax(0,1fr)]">
      <ClientDetailSidebar client={client} assign={assign} />

      <div className="min-w-0 space-y-6">
        <ClientDetailNav />
        <BillingSection summary={billingSummary} userId={client.userId} />
        <CompanyInformationSection
          profiles={companyProfiles}
          onEdit={
            editCompany.kind === "mutation" && editCompany.allowed
              ? () =>
                  editCompany.open({
                    id: client.id,
                    userId: client.userId,
                  })
              : undefined
          }
        />
        <SubscriptionsSection
          subscriptions={subscriptions}
          suspend={suspend}
          expire={expire}
          cancel={cancel}
        />
      </div>
    </div>
  );
}
