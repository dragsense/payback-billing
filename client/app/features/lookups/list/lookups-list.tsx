import { RotateCcw, Trash2 } from "lucide-react";
import type { ILookupValue, IPaginatedResponse } from "@payback-billing/contracts";
import { EUserLevels } from "@payback-billing/contracts";
import { ListPagination, TrashToggle } from "~/components/layout-ui";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { useSession } from "~/features/auth";
import { useI18n } from "~/hooks";
import { useOp, type QueryOpComponentProps } from "~/ops";
import { LOOKUP_TABS, lookupTabMeta, type LookupKind } from "../kinds";
import { isLookupKind } from "../api";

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
  const deleteOp = useOp(store, "deleteLookup");
  const restoreOp = useOp(store, "restoreLookup");
  const showDeleted = params.deleted === true;

  if (deleteOp.kind !== "mutation" || restoreOp.kind !== "mutation") {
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
        ? t("lookups.loadFailed")
        : null;

  return (
    <>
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
        {canDelete ? <TrashToggle params={params} setParams={setParams} /> : null}
        {createOp.kind === "mutation" && createOp.allowed ? (
          <Button
            type="button"
            className="sm:ms-auto"
            onClick={() => createOp.open({ kind })}
          >
            {t("lookups.newKind", { kind: t(lookupTabMeta(kind).valueLabelKey) })}
          </Button>
        ) : null}
      </div>

      {isPending ? (
        <p className="mt-4 text-sm text-muted-foreground">{t("lookups.loading")}</p>
      ) : null}
      {errorMessage ? (
        <p className="mt-4 text-sm text-destructive">{errorMessage}</p>
      ) : null}

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {rows.map((row) => {
          const serialRow = row as ILookupValue & {
            registeredSerialNo?: string | null;
            unregisteredSerialNo?: string | null;
            rule?: string | null;
          };
          const hasSerials =
            serialRow.registeredSerialNo || serialRow.unregisteredSerialNo;
          return (
          <div
            key={row.id}
            className="group relative flex flex-col gap-2 rounded-xl border border-border/70 bg-card p-3"
          >
            <p className="truncate pr-6 text-sm font-medium">{row.value}</p>
            <Badge variant={row.isSystem ? "outline" : "secondary"} className="w-fit">
              {row.isSystem ? t("lookups.badgeSystem") : t("lookups.badgeCustom")}
            </Badge>
            {hasSerials ? (
              <p className="truncate text-xs text-muted-foreground">
                {serialRow.registeredSerialNo
                  ? `Reg: ${serialRow.registeredSerialNo}`
                  : null}
                {serialRow.registeredSerialNo && serialRow.unregisteredSerialNo
                  ? " · "
                  : null}
                {serialRow.unregisteredSerialNo
                  ? `Unreg: ${serialRow.unregisteredSerialNo}`
                  : null}
              </p>
            ) : null}
            {serialRow.rule ? (
              <p className="truncate text-xs text-muted-foreground">
                Rule: {serialRow.rule}
              </p>
            ) : null}
            {canDelete && showDeleted ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute top-1.5 right-1.5 size-6"
                aria-label={t("common.actions.restore")}
                disabled={restoreOp.isPending}
                onClick={() =>
                  void restoreOp.run({ id: row.id, kind }).catch(() => {})
                }
              >
                <RotateCcw className="size-3.5" />
              </Button>
            ) : canDelete && deleteOp.allowed !== false ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute top-1.5 right-1.5 size-6 opacity-0 transition-opacity group-hover:opacity-100"
                aria-label={t("common.actions.delete")}
                disabled={deleteOp.isPending}
                onClick={() =>
                  void deleteOp.run({ id: row.id, kind }).catch(() => {})
                }
              >
                <Trash2 className="size-3.5" />
              </Button>
            ) : null}
          </div>
          );
        })}
        {!isPending && !errorMessage && rows.length === 0 ? (
          <p className="col-span-full text-sm text-muted-foreground">
            {t("lookups.empty")}
          </p>
        ) : null}
      </div>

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
            setParams({
              ...params,
              page: Number(params.page ?? 1) + 1,
            })
          }
        />
      ) : null}
    </>
  );
}
