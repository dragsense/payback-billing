import type {
  ILookupValue,
  IPaginatedResponse,
} from "@payback-billing/contracts";
import { EUserLevels } from "@payback-billing/contracts";
import {
  CardRow,
  DeleteRowButton,
  EditRowButton,
  EmptyState,
  ListPagination,
  ListStats,
  RestoreRowButton,
  TrashToggle,
} from "~/components/layout-ui";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { useSession } from "~/features/auth";
import { useI18n } from "~/hooks";
import { useOp, type QueryOpComponentProps } from "~/ops";
import { LOOKUP_TABS, lookupTabMeta, type LookupKind } from "../kinds";
import { isLookupKind } from "../api";

/** A catalogue row plus the columns only some catalogues carry. */
type LookupRow = ILookupValue & {
  registeredSerialNo?: string | null;
  unregisteredSerialNo?: string | null;
  rule?: string | null;
  countryId?: string | null;
  /** Provinces only — loaded so the row can name its country. */
  country?: { value: string } | null;
};

export function LookupsList({
  data,
  isPending,
  isError,
  error,
  store,
  params,
  setParams,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const session = useSession();
  const canDelete = session?.user.level === EUserLevels.PLATFORM_OWNER;
  const createOp = useOp(store, "createLookup");
  const updateOp = useOp(store, "updateLookup");
  const deleteOp = useOp(store, "deleteLookup");
  const restoreOp = useOp(store, "restoreLookup");
  const showDeleted = params.deleted === true;

  const kind: LookupKind = isLookupKind(params.kind) ? params.kind : "hs-codes";
  const page = data as IPaginatedResponse<LookupRow> | undefined;
  const rows = page?.data ?? [];
  const search = typeof params.search === "string" ? params.search : "";
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("lookups.loadFailed")
        : null;

  return (
    <>
      <Tabs
        value={kind}
        onValueChange={(next) => {
          if (!isLookupKind(next)) return;
          setParams({ ...params, kind: next, page: 1 });
        }}
      >
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 sm:w-fit">
          {LOOKUP_TABS.map((tab) => (
            <TabsTrigger key={tab.kind} value={tab.kind} className="px-3">
              {t(tab.labelKey)}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <Input
          className="sm:max-w-xs"
          placeholder={t("lookups.searchPlaceholder")}
          value={search}
          onChange={(e) =>
            setParams({
              ...params,
              search: e.target.value || undefined,
              page: 1,
            })
          }
        />
        {canDelete ? (
          <TrashToggle params={params} setParams={setParams} />
        ) : null}
        {createOp.kind === "mutation" && createOp.allowed ? (
          <Button
            type="button"
            className="sm:ms-auto"
            onClick={() => createOp.open({ kind })}
          >
            {t("lookups.newKind", {
              kind: t(lookupTabMeta(kind).valueLabelKey),
            })}
          </Button>
        ) : null}
      </div>

      <ListStats store={store} name="listLookups" className="mb-0 mt-4" />

      {isPending ? (
        <p className="mt-4 text-sm text-muted-foreground">
          {t("lookups.loading")}
        </p>
      ) : null}
      {errorMessage ? (
        <p className="mt-4 text-sm text-destructive">{errorMessage}</p>
      ) : null}

      {/* Four to a row on a wide screen — these are short values, so more
          columns means less scrolling through a 7769-row catalogue. */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {rows.map((row) => (
          <CardRow
            key={row.id}
            size="sm"
            title={row.value}
            actions={
              showDeleted ? (
                <RestoreRowButton
                  op={restoreOp}
                  id={row.id}
                  vars={{ kind }}
                  iconOnly
                />
              ) : (
                <>
                  <EditRowButton
                    op={updateOp}
                    payload={{ kind, row }}
                    iconOnly
                  />
                  {canDelete ? (
                    <DeleteRowButton
                      op={deleteOp}
                      id={row.id}
                      vars={{ kind }}
                      iconOnly
                    />
                  ) : null}
                </>
              )
            }
          >
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant={row.isSystem ? "outline" : "secondary"}
                className="w-fit"
              >
                {row.isSystem
                  ? t("lookups.badgeSystem")
                  : t("lookups.badgeCustom")}
              </Badge>
              {row.rule ? (
                <Badge variant="outline" className="w-fit">
                  {row.rule}
                </Badge>
              ) : null}
              {/* Provinces repeat across countries, so the row says which. */}
              {row.country?.value ? (
                <Badge variant="outline" className="w-fit">
                  {row.country.value}
                </Badge>
              ) : null}
            </div>
            {row.registeredSerialNo || row.unregisteredSerialNo ? (
              <p className="mt-2 truncate text-xs text-muted-foreground">
                {[
                  row.registeredSerialNo
                    ? `${t("lookups.serials.registered")}: ${row.registeredSerialNo}`
                    : null,
                  row.unregisteredSerialNo
                    ? `${t("lookups.serials.unregistered")}: ${row.unregisteredSerialNo}`
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            ) : null}
          </CardRow>
        ))}
      </div>

      {!isPending && !errorMessage && rows.length === 0 ? (
        <EmptyState className="mt-4" title={t("lookups.empty")} />
      ) : null}

      {page ? (
        <ListPagination
          className="mt-4 flex items-center gap-2"
          page={page.page}
          lastPage={page.lastPage}
          hasNextPage={page.hasNextPage}
          onPrevious={() =>
            setParams({
              ...params,
              page: Math.max(1, Number(params.page ?? 1) - 1),
            })
          }
          onNext={() =>
            setParams({ ...params, page: Number(params.page ?? 1) + 1 })
          }
        />
      ) : null}
    </>
  );
}
