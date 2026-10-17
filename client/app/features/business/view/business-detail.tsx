import { useEffect, useState } from "react";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import {
  ESubscriptionFeatures,
  EUserLevels,
  type IBusiness,
  type ICompany,
} from "@payback-billing/contracts";
import { ApiKeysSection } from "~/features/api-key";
import { useSession } from "~/features/auth";
import { IntegrationsSection } from "~/features/business-integration";
import { CompanySection } from "~/features/company";
import { UserSummarySection } from "~/features/user";
import { ActiveSubscriptionCard } from "~/features/business-subscription";
import { useI18n } from "~/hooks";
import {
  OpsComponent,
  useMaybeOp,
  useOp,
  type QueryOpComponentProps,
} from "~/ops";
import {
  BusinessDetailNav,
  type BusinessTab,
} from "./business-detail-nav";
import { BusinessDetailSidebar } from "./business-detail-sidebar";
import { BusinessFeaturesSection } from "~/features/business-features";
import { BusinessAdminSection } from "./sections/business-admin-section";

export function BusinessDetail({
  data,
  isPending,
  isError,
  error,
  store,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const [tab, setTab] = useState<BusinessTab>("company");
  const editBusiness = useOp(store, "updateBusiness");
  const deactivate = useOp(store, "deactivateBusiness");
  const activate = useOp(store, "activateBusiness");
  const impersonate = useOp(store, "impersonateBusiness");
  // Each record is edited on its own endpoint, so each has its own op.
  const editCompany = useMaybeOp(store, "updateCompany");
  const createCompany = useMaybeOp(store, "createBusinessCompany");
  const editOwner = useMaybeOp(store, "updateUser");
  const companyOp = useOp(store, "getBusinessCompany");
  // Customization's own branding form, hosted in a modal on this page.
  const brandingOp = useOp(store, "getBranding");
  const [customizing, setCustomizing] = useState(false);
  const session = useSession();
  const isPlatformOwner = session?.user.level === EUserLevels.PLATFORM_OWNER;
  // The platform owner may theme any business (the server checks its plan);
  // a business owner only when their own plan includes customization.
  const canCustomize =
    isPlatformOwner ||
    Boolean(
      session?.user.subscriptionFeatures?.includes(
        ESubscriptionFeatures.CUSTOMIZATION,
      ),
    );

  const business = (data as IBusiness) || undefined;

  useEffect(() => {
    // Scoped by the business, not its owner: an NTN may repeat across owners.
    if (business?.id && companyOp.kind === "query") {
      companyOp.setParams({ businessId: business.id });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [business?.id]);

  if (
    editBusiness.kind !== "mutation" ||
    deactivate.kind !== "mutation" ||
    activate.kind !== "mutation" ||
    editBusiness.kind !== "mutation"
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
    companyOp.kind === "query"
      ? (companyOp.data as ICompany | null | undefined)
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
        deactivate={deactivate}
        activate={activate}
        impersonate={impersonate.kind === "mutation" ? impersonate : undefined}
        onCustomize={
          canCustomize && brandingOp.kind === "query" && brandingOp.allowed
            ? () => {
                brandingOp.setParams({ businessId: business.id });
                setCustomizing(true);
              }
            : undefined
        }
      >
        {/* Feature overrides are the platform owner's alone (server-side too). */}
        {isPlatformOwner ? (
          <BusinessFeaturesSection
            store={store}
            businessId={business.id}
            title={t("businesses.detail.features")}
          />
        ) : null}
        {/* The page's sections are chosen here; their content sits on the right,
            under the owner. */}
        <BusinessDetailNav value={tab} onChange={setTab} />
      </BusinessDetailSidebar>

      <div className="min-w-0 space-y-6">
        {/* Pinned above every tab — whose business this is matters throughout.
            Owned by the user feature, which reads the owner via its own op. */}
        <UserSummarySection
          store={store}
          userId={business.userId}
          title={t("businesses.detail.owner")}
          fallback={business.user}
          onEdit={
            editOwner?.kind === "mutation" && editOwner.allowed
              ? (user) => editOwner.open({ user })
              : undefined
          }
        />

        {tab === "company" ? (
          <CompanySection
            company={companyInformation}
            title={t("businesses.detail.company")}
            emptyText={t("businesses.detail.noCompanyInfo")}
            onEdit={
              editCompany?.kind === "mutation" && editCompany.allowed
                ? (company) => editCompany.open({ company })
                : undefined
            }
            // Only once loaded and confirmed missing — not while fetching.
            onCreate={
              business &&
              createCompany?.kind === "mutation" &&
              createCompany.allowed &&
              companyOp.kind === "query" &&
              !companyOp.isPending
                ? () => createCompany.open({ businessId: business.id })
                : undefined
            }
          />
        ) : null}

        {tab === "integrations" ? (
          <IntegrationsSection
            store={store}
            businessId={business.id}
            // The platform's own business has no plan to gate providers by.
            isPlatform={Boolean(business.isPlatform)}
            title={t("businesses.detail.integrations")}
            emptyText={t("businesses.detail.noIntegrations")}
          />
        ) : null}

        {/* The business's ADMIN login — profile, password, two-step methods. */}
        {tab === "admin" ? (
          <>
            <BusinessAdminSection store={store} businessId={business.id} />
            {/* Keys sign in as this admin; the owner's id stands for it. */}
            {business.userId ? (
              <ApiKeysSection
                store={store}
                userId={business.userId}
                title={t("businesses.detail.apiKeys")}
              />
            ) : null}
          </>
        ) : null}

        {/*
          Owned by business-subscription — the card brings its own ops, actions
          and history modal, so nothing about subscriptions is built here.
        */}
        {tab === "subscription" ? (
          business.isPlatform ? (
            <p className="text-sm text-muted-foreground">
              {t("businesses.detail.platformNoSubscription")}
            </p>
          ) : (
            <ActiveSubscriptionCard store={store} businessId={business.id} />
          )
        ) : null}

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
