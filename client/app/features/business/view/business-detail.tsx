import { useEffect } from "react";
import type {
  IApiKey,
  IBusinessIntegration,
  ICompanyInformation,
  IPaginatedResponse,
} from "@payback-billing/contracts";
import { ActiveSubscriptionCard } from "~/features/business-subscription";
import { useI18n } from "~/hooks";
import { useOp, type QueryOpComponentProps } from "~/ops";
import type { IBillingOutstandingSummary } from "@payback-billing/contracts";
import { BusinessDetailNav } from "./business-detail-nav";
import { BusinessDetailSidebar } from "./business-detail-sidebar";
import { ApiKeysSection } from "./sections/api-keys-section";
import { BillingSection } from "./sections/billing-section";
import { CompanyInformationSection } from "./sections/company-information-section";
import { FeaturesSection } from "./sections/features-section";
import { IntegrationsSection } from "./sections/integrations-section";
import { OwnerSection } from "./sections/owner-section";
import type { BusinessDetailRow } from "./types";

export function BusinessDetail({
  data,
  isPending,
  isError,
  error,
  store,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const editBusiness = useOp(store, "updateBusiness");
  const integrate = useOp(store, "createBusinessIntegration");
  const intsOp = useOp(store, "listBusinessIntegrationsForBusiness");
  const editIntegration = useOp(store, "updateBusinessIntegration");
  const removeIntegration = useOp(store, "deleteBusinessIntegration");
  const restoreIntegration = useOp(store, "restoreBusinessIntegration");
  const apiKeysOp = useOp(store, "listApiKeys");
  const createApiKey = useOp(store, "createApiKey");
  const revokeApiKey = useOp(store, "revokeApiKey");
  const billingSummaryOp = useOp(store, "getOutstandingBillings");
  const companyInfoOp = useOp(store, "getCompanyInformationForUser");

  const business = data as BusinessDetailRow | null | undefined;

  useEffect(() => {
    if (business?.userId && billingSummaryOp.kind === "query") {
      billingSummaryOp.setParams({ userId: business.userId });
    }
    if (business?.userId && companyInfoOp.kind === "query") {
      companyInfoOp.setParams({ userId: business.userId });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [business?.userId]);

  if (
    editBusiness.kind !== "mutation" ||
    integrate.kind !== "mutation" ||
    createApiKey.kind !== "mutation" ||
    revokeApiKey.kind !== "mutation"
  ) {
    return null;
  }

  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("businesses.detail.loadFailed")
        : null;

  const intsPage =
    intsOp.kind === "query"
      ? (intsOp.data as IPaginatedResponse<IBusinessIntegration> | undefined)
      : undefined;
  const integrations = intsPage?.data ?? [];

  const apiKeysPage =
    apiKeysOp.kind === "query"
      ? (apiKeysOp.data as IPaginatedResponse<IApiKey> | undefined)
      : undefined;
  const apiKeys = apiKeysPage?.data ?? [];

  const billingSummary =
    billingSummaryOp.kind === "query"
      ? (billingSummaryOp.data as IBillingOutstandingSummary | null | undefined)
      : undefined;

  const companyInformation =
    companyInfoOp.kind === "query"
      ? (companyInfoOp.data as ICompanyInformation | null | undefined)
      : undefined;

  if (isPending && !business) {
    return (
      <p className="text-sm text-muted-foreground">
        {t("businesses.detail.loading")}
      </p>
    );
  }

  if (errorMessage || !business) {
    return (
      <p className="text-sm text-destructive">
        {errorMessage ?? t("businesses.notFound")}
      </p>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(16rem,20rem)_minmax(0,1fr)]">
      <BusinessDetailSidebar
        business={business}
        companyInformation={companyInformation}
        editBusiness={editBusiness}
        integrate={integrate}
        createApiKey={createApiKey}
      />

      <div className="min-w-0 space-y-6">
        <BusinessDetailNav />
        <OwnerSection business={business} />
        {/*
          Owned by business-subscription — the card brings its own ops, actions
          and history modal, so nothing about subscriptions is built here.
        */}
        <ActiveSubscriptionCard store={store} businessId={business.id} />
        <BillingSection summary={billingSummary} />
        <CompanyInformationSection companyInformation={companyInformation} />
        <IntegrationsSection
          integrations={integrations}
          listOp={intsOp}
          edit={editIntegration}
          remove={removeIntegration}
          restore={restoreIntegration}
        />
        <ApiKeysSection apiKeys={apiKeys} revokeApiKey={revokeApiKey} />
        <FeaturesSection business={business} />
      </div>
    </div>
  );
}
