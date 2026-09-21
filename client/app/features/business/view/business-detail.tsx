import { useEffect, useState } from "react";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import type { ICompanyInformation } from "@payback-billing/contracts";
import { ApiKeysSection } from "~/features/api-key";
// Deep import: the billings barrel also exports ops packs, and those packs
// pick client/business ops — going through the barrel from a view would
// close an import cycle.
import { OutstandingBillingsSection } from "~/features/billings/view/outstanding-billings-section";
import { IntegrationsSection } from "~/features/business-integration";
import { CompanyInformationSection } from "~/features/company-information";
import { UserSummarySection } from "~/features/user";
import { ActiveSubscriptionCard } from "~/features/business-subscription/view/active-subscription-card";
import { useI18n } from "~/hooks";
import { OpsComponent, useOp, type QueryOpComponentProps } from "~/ops";
import { BusinessDetailNav } from "./business-detail-nav";
import { BusinessDetailSidebar } from "./business-detail-sidebar";
import { FeaturesSection } from "./sections/features-section";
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
  const resetPassword = useOp(store, "resetBusinessPassword");
  const deactivate = useOp(store, "deactivateBusiness");
  const activate = useOp(store, "activateBusiness");
  const createApiKey = useOp(store, "createApiKey");
  const companyInfoOp = useOp(store, "getCompanyInformationForUser");
  const billingsListOp = useOp(store, "listBillings");
  const backupsOp = useOp(store, "listBillingBackups");
  // Customization's own branding form, hosted in a modal on this page.
  const brandingOp = useOp(store, "getBranding");
  const [customizing, setCustomizing] = useState(false);

  const business = data as BusinessDetailRow || undefined;

  useEffect(() => {
    if (business?.userId && companyInfoOp.kind === "query") {
      companyInfoOp.setParams({ userId: business.userId });
    }
    // The billings list is billings own component — scope it to this owner.
    if (business?.userId && billingsListOp.kind === "query") {
      billingsListOp.setParams({
        page: 1,
        limit: 10,
        recipientUserId: business.userId,
      });
    }
    if (business?.userId && backupsOp.kind === "query") {
      backupsOp.setParams({ page: 1, limit: 10, userId: business.userId });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [business?.userId]);

  if (
    editBusiness.kind !== "mutation" ||
    resetPassword.kind !== "mutation" ||
    deactivate.kind !== "mutation" ||
    activate.kind !== "mutation" ||
    createApiKey.kind !== "mutation"
  ) {
    return null;
  }

  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("businesses.detail.loadFailed")
        : null;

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
        resetPassword={resetPassword}
        deactivate={deactivate}
        activate={activate}
        createApiKey={createApiKey}
        onCustomize={
          brandingOp.kind === "query" && brandingOp.allowed
            ? () => {
                brandingOp.setParams({ businessId: business.id });
                setCustomizing(true);
              }
            : undefined
        }
      >
        {/* Owned by the user feature — it reads the owner via its own op. */}
        <UserSummarySection
          store={store}
          userId={business.userId}
          title={t("businesses.detail.owner")}
          fallback={business.user}
        />
        <CompanyInformationSection
          store={store}
          userId={business.userId}
          title={t("businesses.detail.company")}
          emptyText={t("businesses.detail.noCompanyInfo")}
          compact
        />
        <FeaturesSection business={business} />
      </BusinessDetailSidebar>

      <div className="min-w-0 space-y-6">
        <BusinessDetailNav />
        <IntegrationsSection
          store={store}
          title={t("businesses.detail.integrations")}
          emptyText={t("businesses.detail.noIntegrations")}
        />
        {/*
          Owned by business-subscription — the card brings its own ops, actions
          and history modal, so nothing about subscriptions is built here.
        */}
        <ActiveSubscriptionCard store={store} businessId={business.id} />
        {/* Owned by billings: the totals card, billings own list, then backups. */}
        <OutstandingBillingsSection
          store={store}
          userId={business.userId}
          title={t("businesses.detail.billing")}
        />
        <OpsComponent store={store} name="listBillings" />
        <OpsComponent store={store} name="listBillingBackups" />
        <ApiKeysSection
          store={store}
          title={t("businesses.detail.apiKeys")}
        />
      </div>

      {customizing ? (
        <Modal
          open
          title={t("businesses.detail.customization")}
          description={t("businesses.detail.customizationDescription")}
          onClose={() => setCustomizing(false)}
          className={MODAL_LARGE_CLASS}
        >
          <OpsComponent store={store} name="getBranding" />
        </Modal>
      ) : null}
    </div>
  );
}
