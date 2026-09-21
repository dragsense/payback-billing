import { useEffect } from "react";
import type { ICompanyInformation } from "@payback-billing/contracts";
import { DetailField } from "~/components/layout-ui";
// Deep import — see the note in business-detail.tsx.
import { OutstandingBillingsSection } from "~/features/billings/view/outstanding-billings-section";
import { ClientSubscriptionsCard } from "~/features/client-subscription/view/client-subscriptions-card";
import { useI18n } from "~/hooks";
import { OpsComponent, useOp, type QueryOpComponentProps } from "~/ops";
import { ClientDetailNav } from "./client-detail-nav";
import { ClientDetailSidebar } from "./client-detail-sidebar";
import { CompanyInformationSection } from "./sections/company-information-section";
import type { ClientDetailRow } from "./types";

export function ClientDetail({
  data,
  isPending,
  isError,
  error,
  store,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const companyInfoOp = useOp(store, "getCompanyInformationForUser");
  const companyProfilesOp = useOp(store, "getCompanyProfilesForUser");
  const editCompany = useOp(store, "updateClientCompany");
  const billingsListOp = useOp(store, "listBillings");
  const backupsOp = useOp(store, "listBillingBackups");
  const deactivate = useOp(store, "deactivateClient");
  const activate = useOp(store, "activateClient");

  const client = data as ClientDetailRow | null | undefined;

  useEffect(() => {
    if (client?.userId && companyInfoOp.kind === "query") {
      companyInfoOp.setParams({ userId: client.userId });
    }
    if (client?.userId && companyProfilesOp.kind === "query") {
      companyProfilesOp.setParams({ userId: client.userId });
    }
    // The billings list and backups panel are billings own components —
    // scope both to this client's portal user.
    if (client?.userId && billingsListOp.kind === "query") {
      billingsListOp.setParams({
        page: 1,
        limit: 10,
        recipientUserId: client.userId,
      });
    }
    if (client?.userId && backupsOp.kind === "query") {
      backupsOp.setParams({ page: 1, limit: 10, userId: client.userId });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client?.userId]);

  if (deactivate.kind !== "mutation" || activate.kind !== "mutation") {
    return null;
  }

  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("clients.detail.loadFailed")
        : null;

  const companyProfiles =
    companyProfilesOp.kind === "query" && Array.isArray(companyProfilesOp.data)
      ? (companyProfilesOp.data as ICompanyInformation[])
      : [];
  const defaultProfiles = companyProfiles.filter((p) => !p.integrationType);
  const integrationProfiles = companyProfiles.filter((p) => p.integrationType);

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

  const onEditCompany =
    editCompany.kind === "mutation" && editCompany.allowed
      ? () => editCompany.open({ id: client.id, userId: client.userId })
      : undefined;

  const ownerName = client.user
    ? `${client.user.firstName ?? ""} ${client.user.lastName ?? ""}`.trim()
    : "";

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(16rem,22rem)_minmax(0,1fr)]">
      <ClientDetailSidebar
        client={client}
        deactivate={deactivate}
        activate={activate}
      >
        <section id="owner" className="scroll-mt-20 space-y-2">
          <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
            {t("clients.detail.owner")}
          </h2>
          <div className="grid gap-3 rounded-xl border border-border/70 bg-background p-4">
            <DetailField label={t("clients.detail.name")} value={ownerName} />
            <DetailField label={t("clients.detail.email")} value={client.user?.email} />
          </div>
        </section>
        {/* The default company profile — FBR / PRA profiles sit in the main column. */}
        <CompanyInformationSection
          profiles={defaultProfiles}
          onEdit={onEditCompany}
          title={t("clients.detail.company")}
          emptyText={t("clients.detail.noCompanyInfo")}
          compact
        />
      </ClientDetailSidebar>

      <div className="min-w-0 space-y-6">
        <ClientDetailNav />
        {/*
          All three owned by billings: the totals card, billings own list, and
          the backups panel — each scoped to this client's portal user.
        */}
        <OutstandingBillingsSection
          store={store}
          userId={client.userId}
          title={t("clients.detail.billing")}
        />
        <OpsComponent store={store} name="listBillings" />
        <OpsComponent store={store} name="listBillingBackups" />
        {integrationProfiles.length ? (
          <CompanyInformationSection
            id="integrations"
            profiles={integrationProfiles}
            onEdit={onEditCompany}
            title={t("clients.detail.integrationProfiles")}
            emptyText={t("clients.detail.noIntegrationProfiles")}
          />
        ) : null}
        {/*
          Owned by client-subscription — the card brings its own ops, actions
          and history modals, so nothing about subscriptions is built here.
        */}
        <ClientSubscriptionsCard store={store} clientId={client.id} />
      </div>
    </div>
  );
}
