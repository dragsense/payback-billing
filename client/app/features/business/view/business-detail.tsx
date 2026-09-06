import { useEffect } from "react";
import {
  Building2,
  Cable,
  CreditCard,
  KeyRound,
  Pencil,
  Trash2,
  UserRound,
} from "lucide-react";
import type {
  IApiKey,
  IBusiness,
  IBusinessIntegration,
  IBusinessSubscription,
  IPaginatedResponse,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { useOp, type QueryOpComponentProps } from "~/ops";

type BusinessDetailRow = IBusiness & {
  user?: {
    email?: string;
    firstName?: string;
    lastName?: string;
  } | null;
  companyInformation?: Record<string, unknown> | null;
};

export function BusinessDetail({
  data,
  isPending,
  isError,
  error,
  store,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const editBiz = useOp(store, "updateBusinessFields");
  const editOwner = useOp(store, "updateBusinessOwner");
  const editCompany = useOp(store, "updateBusinessCompany");
  const activate = useOp(store, "activateBusinessSubscription");
  const integrate = useOp(store, "createBusinessIntegration");
  const subsOp = useOp(store, "listBusinessSubscriptionsForBusiness");
  const intsOp = useOp(store, "listBusinessIntegrationsForBusiness");
  const apiKeysOp = useOp(store, "listApiKeysForOwner");
  const createApiKey = useOp(store, "createApiKeyForOwner");
  const revokeApiKey = useOp(store, "revokeApiKeyForOwner");

  const business = data as BusinessDetailRow | null | undefined;

  useEffect(() => {
    if (business?.userId && apiKeysOp.kind === "query") {
      apiKeysOp.setParams({ userId: business.userId });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [business?.userId]);

  if (
    editBiz.kind !== "mutation" ||
    editOwner.kind !== "mutation" ||
    editCompany.kind !== "mutation" ||
    activate.kind !== "mutation" ||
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

  const subsPage =
    subsOp.kind === "query"
      ? (subsOp.data as IPaginatedResponse<IBusinessSubscription> | undefined)
      : undefined;
  const intsPage =
    intsOp.kind === "query"
      ? (intsOp.data as IPaginatedResponse<IBusinessIntegration> | undefined)
      : undefined;

  const activeSub = (subsPage?.data ?? []).find((s) => s.isActive);
  const integrations = intsPage?.data ?? [];
  const apiKeysPage =
    apiKeysOp.kind === "query"
      ? (apiKeysOp.data as IPaginatedResponse<IApiKey> | undefined)
      : undefined;
  const apiKeys = apiKeysPage?.data ?? [];

  if (isPending && !business) {
    return (
      <Page title={t("businesses.detail.title")}>
        <p className="text-sm text-muted-foreground">
          {t("businesses.detail.loading")}
        </p>
      </Page>
    );
  }

  if (errorMessage || !business) {
    return (
      <Page title={t("businesses.detail.title")}>
        <p className="text-sm text-destructive">
          {errorMessage ?? t("businesses.notFound")}
        </p>
      </Page>
    );
  }

  const ownerName = business.user
    ? `${business.user.firstName ?? ""} ${business.user.lastName ?? ""}`.trim()
    : null;

  return (
    <Page
      title={business.name}
      description={business.subdomain ?? t("businesses.noSubdomain")}
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(16rem,20rem)_minmax(0,1fr)]">
        <aside className="space-y-4 rounded-xl border border-border/70 bg-muted/20 p-4">
          <div className="flex items-center gap-3">
            <div className="flex size-12 items-center justify-center rounded-full bg-primary/10">
              <Building2 className="size-6 text-primary" />
            </div>
            <div className="min-w-0">
              <p className="truncate font-medium">{business.name}</p>
              <p className="truncate text-xs text-muted-foreground">
                {business.subdomain ?? t("common.status.dash")}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {editBiz.allowed ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => editBiz.open(business)}
              >
                <Pencil className="size-3.5" />
                {t("businesses.detail.editBusiness")}
              </Button>
            ) : null}
            {editOwner.allowed ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => editOwner.open(business)}
              >
                <UserRound className="size-3.5" />
                {t("businesses.detail.editOwner")}
              </Button>
            ) : null}
            {editCompany.allowed ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => editCompany.open(business)}
              >
                <Pencil className="size-3.5" />
                {t("businesses.detail.editCompany")}
              </Button>
            ) : null}
          </div>

          <div className="space-y-2 border-t border-border/60 pt-4">
            {activate.allowed ? (
              <Button
                type="button"
                className="w-full"
                onClick={() =>
                  activate.open({ businessId: business.id })
                }
              >
                <CreditCard className="size-4" />
                {t("businesses.activate.title")}
              </Button>
            ) : null}
            {integrate.allowed ? (
              <Button
                type="button"
                variant="secondary"
                className="w-full"
                onClick={() =>
                  integrate.open({ businessId: business.id })
                }
              >
                <Cable className="size-4" />
                {t("businesses.detail.integrate")}
              </Button>
            ) : null}
            {createApiKey.allowed && business.userId ? (
              <Button
                type="button"
                variant="secondary"
                className="w-full"
                onClick={() =>
                  createApiKey.open({ userId: business.userId })
                }
              >
                <KeyRound className="size-4" />
                {t("businesses.detail.createApiKey")}
              </Button>
            ) : null}
          </div>
        </aside>

        <div className="space-y-6">
          <section className="space-y-2">
            <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
              {t("businesses.detail.owner")}
            </h2>
            <p className="text-sm">
              {ownerName || t("common.status.dash")}
              {business.user?.email ? (
                <span className="text-muted-foreground">
                  {" "}
                  · {business.user.email}
                </span>
              ) : null}
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
              {t("businesses.detail.activeSubscription")}
            </h2>
            {activeSub ? (
              <p className="text-sm">
                {t("businesses.detail.plan", {
                  id: activeSub.subscriptionId.slice(0, 8),
                })}
                {activeSub.selectedFrequency
                  ? ` · ${activeSub.selectedFrequency}`
                  : ""}
                {activeSub.timezone ? ` · ${activeSub.timezone}` : ""}
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">
                {t("businesses.detail.noActivePlan")}
              </p>
            )}
          </section>

          <section className="space-y-2">
            <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
              {t("businesses.detail.integrations")}
            </h2>
            {integrations.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t("businesses.detail.noIntegrations")}
              </p>
            ) : (
              <ul className="space-y-2">
                {integrations.map((row) => (
                  <li
                    key={row.id}
                    className="flex items-center justify-between rounded-lg border border-border/60 px-3 py-2 text-sm"
                  >
                    <span>{row.type}</span>
                    <span className="text-muted-foreground">
                      {row.isEnabled
                        ? t("common.status.enabled")
                        : t("common.status.disabled")}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="space-y-2">
            <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
              {t("businesses.detail.apiKeys")}
            </h2>
            {apiKeys.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t("businesses.detail.noApiKeys")}
              </p>
            ) : (
              <ul className="space-y-2">
                {apiKeys.map((row) => {
                  const revoked = Boolean(row.revokedAt);
                  const expired =
                    !revoked &&
                    row.expiresAt != null &&
                    new Date(row.expiresAt).getTime() <= Date.now();
                  return (
                    <li
                      key={row.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border/60 px-3 py-2 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium">{row.name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {row.keyPrefix}
                          {row.expiresAt
                            ? ` · ${t("apiKeys.list.expiresOn", {
                                date: new Date(
                                  row.expiresAt,
                                ).toLocaleDateString(),
                              })}`
                            : ` · ${t("apiKeys.list.neverExpires")}`}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="text-xs text-muted-foreground">
                          {revoked
                            ? t("apiKeys.list.revoked")
                            : expired
                              ? t("apiKeys.list.expired")
                              : t("common.status.active")}
                        </span>
                        {!revoked && revokeApiKey.allowed ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-7"
                            aria-label={t("apiKeys.list.revoke")}
                            onClick={() => revokeApiKey.run({ id: row.id })}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="space-y-2">
            <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
              {t("businesses.detail.features")}
            </h2>
            <p className="text-sm text-muted-foreground">
              {t("businesses.fields.includeFeatures")}:{" "}
              {(business.includeFeatures ?? []).join(", ") ||
                t("common.status.none")}
              <br />
              {t("businesses.fields.excludeFeatures")}:{" "}
              {(business.excludeFeatures ?? []).join(", ") ||
                t("common.status.none")}
            </p>
          </section>
        </div>
      </div>
    </Page>
  );
}
