import type { ReactNode } from "react";
import { Power, PowerOff, UserRound } from "lucide-react";
import { notify } from "~/components/layout-ui";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import type { OpView } from "~/ops";
import type { IClient } from "@payback-billing/contracts";

type MutationOp = Extract<OpView, { kind: "mutation" }>;

/**
 * The client's identity, status actions, and the summary panels (owner,
 * default company profile) passed as children. Subscription actions live on
 * the subscriptions card, next to the rows they act on.
 */
export function ClientDetailSidebar({
  client,
  deactivate,
  activate,
  children,
}: {
  client: IClient;
  deactivate: MutationOp;
  activate: MutationOp;
  children?: ReactNode;
}) {
  const { t } = useI18n();
  const name = client.user
    ? `${client.user.firstName ?? ""} ${client.user.lastName ?? ""}`.trim()
    : null;
  // Activity lives on the client's login — `users.isActive`.
  const isActive = client.user?.isActive !== false;
  const statusOp = isActive ? deactivate : activate;

  return (
    <aside className="space-y-4 rounded-xl border border-border/70 bg-muted/20 p-4">
      <div className="flex items-center gap-3">
        <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary/10">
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
        <Badge
          variant={isActive ? "secondary" : "destructive"}
          className="ml-auto shrink-0"
        >
          {t(isActive ? "clients.detail.statusActive" : "clients.detail.statusInactive")}
        </Badge>
      </div>

      {statusOp.allowed ? (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant={isActive ? "destructive" : "outline"}
            disabled={statusOp.isPending}
            onClick={() =>
              void statusOp
                .run({ id: client.id })
                .catch((error: unknown) => {
                  // e.g. "active subscription — suspend it first"
                  if (error instanceof Error) notify.error(error.message);
                })
            }
          >
            {isActive ? (
              <PowerOff className="size-3.5" />
            ) : (
              <Power className="size-3.5" />
            )}
            {t(isActive ? "clients.detail.deactivate" : "clients.detail.activate")}
          </Button>
        </div>
      ) : null}

      {children ? (
        <div className="space-y-5 border-t border-border/60 pt-4">{children}</div>
      ) : null}
    </aside>
  );
}
