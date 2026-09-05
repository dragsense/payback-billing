import type { ILookupValue, IPaginatedResponse } from "@payback-billing/contracts";
import { EUserLevels } from "@payback-billing/contracts";
import { CardRow } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { useSession } from "~/features/auth";
import { Page } from "~/layouts/page";
import { useOp, type QueryOpComponentProps } from "~/ops";
import { LOOKUP_TABS, type LookupKind } from "../kinds";
import { isLookupKind } from "../api";

export function LookupsPage({
  data,
  isPending,
  isError,
  error,
  store,
  params,
  setParams,
}: QueryOpComponentProps) {
  const session = useSession();
  const canDelete = session?.user.level === EUserLevels.PLATFORM_OWNER;
  const createOp = useOp(store, "createLookup");
  const deleteOp = useOp(store, "deleteLookup");

  if (createOp.kind !== "mutation" || deleteOp.kind !== "mutation") {
    return null;
  }

  const kind: LookupKind = isLookupKind(params.kind) ? params.kind : "hs-codes";
  const page = data as IPaginatedResponse<ILookupValue> | undefined;
  const rows = page?.data ?? [];
  const search =
    typeof params.search === "string" ? params.search : "";
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? "Failed to load lookups"
        : null;

  return (
    <Page
      title="Lookups"
      description="Global FBR / tax catalog values (HS, rates, items, SROs, UOMs)"
      actions={
        createOp.allowed !== false ? (
          <Button
            type="button"
            onClick={() => createOp.open({ kind })}
          >
            Add value
          </Button>
        ) : null
      }
    >
      <Tabs
        value={kind}
        onValueChange={(next) => {
          if (!isLookupKind(next)) return;
          setParams({
            ...params,
            kind: next,
            page: 1,
          });
        }}
      >
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 sm:w-fit">
          {LOOKUP_TABS.map((tab) => (
            <TabsTrigger key={tab.kind} value={tab.kind} className="px-3">
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <Input
          className="sm:max-w-xs"
          placeholder="Search…"
          value={search}
          onChange={(e) =>
            setParams({
              ...params,
              search: e.target.value || undefined,
              page: 1,
            })
          }
        />
      </div>

      {isPending ? (
        <p className="mt-4 text-sm text-muted-foreground">Loading…</p>
      ) : null}
      {errorMessage ? (
        <p className="mt-4 text-sm text-destructive">{errorMessage}</p>
      ) : null}

      <div className="mt-4 flex flex-col gap-2">
        {rows.map((row) => (
          <CardRow
            key={row.id}
            title={row.value}
            actions={
              canDelete && deleteOp.allowed !== false ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={deleteOp.isPending}
                  onClick={() =>
                    void deleteOp
                      .run({ id: row.id, kind })
                      .catch(() => {})
                  }
                >
                  Delete
                </Button>
              ) : null
            }
          >
            <p className="text-xs text-muted-foreground">
              {row.isSystem ? "system" : "custom"}
            </p>
          </CardRow>
        ))}
        {!isPending && !errorMessage && rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No values yet.</p>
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
