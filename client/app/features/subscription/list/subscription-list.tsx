import type { IPaginatedResponse, ISubscription } from "@payback-billing/contracts";
import { CardRow } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { Page } from "~/layouts/page";
import { useOp, type QueryOpComponentProps } from "~/ops";

export function SubscriptionList({
  data,
  isPending,
  isError,
  error,
  store,
  params,
  setParams,
}: QueryOpComponentProps) {
  const createOp = useOp(store, "createSubscription");
  const updateOp = useOp(store, "updateSubscription");

  if (createOp.kind !== "mutation" || updateOp.kind !== "mutation") {
    return null;
  }

  const page = data as IPaginatedResponse<ISubscription> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? "Failed to load subscriptions"
        : null;

  return (
    <Page
      title="Subscriptions"
      description="Plans that define which modules a business can access"
      actions={
        createOp.allowed ? (
          <Button type="button" onClick={() => createOp.open()}>
            New plan
          </Button>
        ) : null
      }
    >
      {isPending ? (
        <p className="text-sm text-muted-foreground">Loading plans…</p>
      ) : null}
      {errorMessage ? (
        <p className="text-sm text-destructive">{errorMessage}</p>
      ) : null}

      <div className="flex flex-col gap-3">
        {rows.map((row) => (
          <CardRow
            key={row.id}
            title={row.title}
            actions={
              updateOp.allowed ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => updateOp.open(row)}
                >
                  Edit
                </Button>
              ) : null
            }
          >
            <p className="text-sm text-muted-foreground">
              {row.status} · ${Number(row.price).toFixed(2)} ·{" "}
              {(row.features ?? []).join(", ") || "no features"}
            </p>
          </CardRow>
        ))}
        {!isPending && !errorMessage && rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No plans yet.</p>
        ) : null}
      </div>

      {page && page.lastPage > 1 ? (
        <div className="mt-4 flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={Number(params.page ?? 1) <= 1}
            onClick={() =>
              setParams({
                ...params,
                page: Math.max(1, Number(params.page ?? 1) - 1),
              })
            }
          >
            Previous
          </Button>
          <span className="text-xs text-muted-foreground">
            Page {page.page} of {page.lastPage}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!page.hasNextPage}
            onClick={() =>
              setParams({
                ...params,
                page: Number(params.page ?? 1) + 1,
              })
            }
          >
            Next
          </Button>
        </div>
      ) : null}
    </Page>
  );
}
