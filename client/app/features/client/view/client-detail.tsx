import { useEffect, useState } from "react";
import {
  ESubscriptionFeatures,
  EUserLevels,
  type IClient,
  type ICompany,
} from "@payback-billing/contracts";
// Deep import — see the note in business-detail.tsx.
import { ClientSubscriptionsCard } from "~/features/client-subscription/view/client-subscriptions-card";
import { UserSummarySection } from "~/features/user";
import { useSession } from "~/features/auth";
import { useI18n } from "~/hooks";
import {
  OpsComponent,
  useMaybeOp,
  useOp,
  type QueryOpComponentProps,
} from "~/ops";
import { ClientDetailSidebar } from "./client-detail-sidebar";
import { ClientPortalSection } from "./client-portal-section";
import { ClientDetailNav, type ClientTab } from "./client-detail-nav";
import { CompaniesSection } from "~/features/company";

export function ClientDetail({
  data,
  isPending,
  isError,
  error,
  store,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const [tab, setTab] = useState<ClientTab>("company");
  const companiesOp = useOp(store, "getClientCompanies");
  const editClient = useMaybeOp(store, "updateClient");
  const editCompany = useOp(store, "updateClientCompany");
  const editOwner = useMaybeOp(store, "updateUser");

  const client = data as IClient | null | undefined;

  // Client subscriptions are a plan feature — without it the server refuses
  // those routes, so the tab is not offered. Owners are never feature-checked.
  const session = useSession();
  const hasSubscriptions =
    !session ||
    session.user.level <= EUserLevels.SUPER_ADMIN ||
    Boolean(
      session.user.subscriptionFeatures?.includes(
        ESubscriptionFeatures.CLIENTSUBSCRIPTION,
      ),
    );

  useEffect(() => {
    // Scoped by the client, not its user: an NTN may repeat across owners.
    if (client?.id && companiesOp.kind === "query") {
      companiesOp.setParams({ clientId: client.id });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client?.id]);

  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("clients.detail.loadFailed")
        : null;

  const companies =
    companiesOp.kind === "query" && Array.isArray(companiesOp.data)
      ? (companiesOp.data as ICompany[])
      : [];
  // First is the client's main company; any further registrations — which may
  // each carry their own NTN — get their own block in the main column.
  const defaultCompanies = companies.slice(0, 1);
  const otherCompanies = companies.slice(1);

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

  /** The form edits one company, so the row being edited travels with the id. */
  const onEditCompany =
    editCompany.kind === "mutation" && editCompany.allowed
      ? (company: ICompany) =>
          editCompany.open({ id: client.id, company })
      : undefined;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(16rem,22rem)_minmax(0,1fr)]">
      <ClientDetailSidebar
        client={client}
        onEdit={
          editClient?.kind === "mutation" && editClient.allowed
            ? () => editClient.open(client)
            : undefined
        }
      >
        {/* Which section is open; its content sits on the right, under the
            person — the same arrangement as the business page. */}
        <ClientDetailNav
          value={tab}
          onChange={setTab}
          hidden={hasSubscriptions ? [] : ["subscription"]}
        />
        <ClientPortalSection store={store} client={client} />
      </ClientDetailSidebar>

      <div className="min-w-0 space-y-6">
        {/* Pinned above every tab. The link leads to the owner page, where the
            profile and login state live, keyed on `userId`. */}
        <UserSummarySection
          store={store}
          userId={client.userId}
          title={t("clients.detail.owner")}
          fallback={client.user}
          onEdit={
            editOwner?.kind === "mutation" && editOwner.allowed
              ? (user) => editOwner.open({ user })
              : undefined
          }
        />

        {tab === "company" ? (
          <>
            {/* Each company links through to its own page, where its billings
                are — `billings.companyId` is what ties them together. */}
            <CompaniesSection
              companies={defaultCompanies}
              onEdit={onEditCompany}
              title={t("clients.detail.company")}
              emptyText={t("clients.detail.noCompanyInfo")}
            />
            {otherCompanies.length ? (
              <CompaniesSection
                id="other-companies"
                companies={otherCompanies}
                onEdit={onEditCompany}
                title={t("clients.detail.otherCompanies")}
                emptyText={t("clients.detail.noOtherCompanies")}
              />
            ) : null}
          </>
        ) : null}

        {/*
          Owned by client-subscription — the card brings its own ops, actions
          and history modals, so nothing about subscriptions is built here.
        */}
        {tab === "subscription" && hasSubscriptions ? (
          <ClientSubscriptionsCard store={store} clientId={client.id} />
        ) : null}
      </div>
    </div>
  );
}
