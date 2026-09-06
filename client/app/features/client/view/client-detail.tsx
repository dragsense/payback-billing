import { CreditCard, UserRound } from "lucide-react";
import type {
  IClientSubscription,
  IPaginatedResponse,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { useOp, type QueryOpComponentProps } from "~/ops";

type ClientDetailRow = {
  id: string;
  userId: string | null;
  user?: {
    email?: string;
    firstName?: string;
    lastName?: string;
  } | null;
  companyInformation?: Record<string, unknown> | null;
};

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

  if (
    assign.kind !== "mutation" ||
    cancel.kind !== "mutation" ||
    suspend.kind !== "mutation" ||
    expire.kind !== "mutation"
  ) {
    return null;
  }

  const client = data as ClientDetailRow | null | undefined;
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

  if (isPending && !client) {
    return (
      <Page title={t("clients.detail.title")}>
        <p className="text-sm text-muted-foreground">
          {t("clients.detail.loading")}
        </p>
      </Page>
    );
  }

  if (errorMessage || !client) {
    return (
      <Page title={t("clients.detail.title")}>
        <p className="text-sm text-destructive">
          {errorMessage ?? t("clients.notFound")}
        </p>
      </Page>
    );
  }

  const name = client.user
    ? `${client.user.firstName ?? ""} ${client.user.lastName ?? ""}`.trim()
    : null;

  return (
    <Page
      title={name || client.user?.email || t("clients.detail.title")}
      description={client.user?.email ?? undefined}
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(16rem,20rem)_minmax(0,1fr)]">
        <aside className="space-y-4 rounded-xl border border-border/70 bg-muted/20 p-4">
          <div className="flex items-center gap-3">
            <div className="flex size-12 items-center justify-center rounded-full bg-primary/10">
              <UserRound className="size-6 text-primary" />
            </div>
            <div className="min-w-0">
              <p className="truncate font-medium">
                {name || t("common.status.dash")}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {client.user?.email ?? t("common.status.dash")}
              </p>
            </div>
          </div>

          <div className="space-y-2 border-t border-border/60 pt-4">
            {assign.allowed ? (
              <Button
                type="button"
                className="w-full"
                onClick={() => assign.open({ clientId: client.id })}
              >
                <CreditCard className="size-4" />
                {t("clients.assign.title")}
              </Button>
            ) : null}
          </div>
        </aside>

        <div className="space-y-6">
          <section className="space-y-2">
            <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
              {t("clients.detail.subscriptions")}
            </h2>
            {subscriptions.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t("clients.detail.noSubscriptions")}
              </p>
            ) : (
              <ul className="space-y-2">
                {subscriptions.map((row) => (
                  <li
                    key={row.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 px-3 py-2 text-sm"
                  >
                    <div>
                      <p>
                        {row.clientSubscriptionId.slice(0, 8)}
                        {row.timezone ? ` · ${row.timezone}` : ""}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {row.isActive
                          ? t("clients.detail.statusActive")
                          : t("clients.detail.statusInactive")}
                        {row.accessUntil
                          ? ` · ${t("clients.detail.accessUntil", {
                              date: new Date(row.accessUntil).toLocaleDateString(),
                            })}`
                          : ""}
                      </p>
                    </div>
                    {row.isActive ? (
                      <div className="flex gap-2">
                        {suspend.allowed ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={suspend.isPending}
                            onClick={() => void suspend.run({ id: row.id })}
                          >
                            {t("clients.detail.suspend")}
                          </Button>
                        ) : null}
                        {expire.allowed ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={expire.isPending}
                            onClick={() => void expire.run({ id: row.id })}
                          >
                            {t("clients.detail.expire")}
                          </Button>
                        ) : null}
                        {cancel.allowed ? (
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            disabled={cancel.isPending}
                            onClick={() => void cancel.run({ id: row.id })}
                          >
                            {t("clients.detail.cancel")}
                          </Button>
                        ) : null}
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </Page>
  );
}
