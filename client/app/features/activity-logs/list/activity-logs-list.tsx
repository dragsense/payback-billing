import {
  EActivityStatus,
  EActivityType,
  type IActivityLog,
  type IPaginatedResponse,
} from "@payback-billing/contracts";
import {
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  Eye,
  FileInput,
  FileOutput,
  KeyRound,
  ListChecks,
  ListPlus,
  ListX,
  LogIn,
  LogOut,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  UserPlus,
  XCircle,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import { Input } from "~/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { cn } from "~/lib/utils";
import type { QueryOpComponentProps } from "~/ops";

type ColorKey =
  | "emerald"
  | "sky"
  | "rose"
  | "amber"
  | "violet"
  | "purple"
  | "indigo"
  | "slate";

const COLOR_CLASSES: Record<ColorKey, string> = {
  emerald: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  sky: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
  rose: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
  amber: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  violet: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
  purple: "bg-purple-500/10 text-purple-600 dark:text-purple-400",
  indigo: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400",
  slate: "bg-slate-500/10 text-slate-600 dark:text-slate-400",
};

const ACTIVITY_TYPE_META: Record<
  EActivityType,
  { icon: LucideIcon; color: ColorKey }
> = {
  [EActivityType.CREATE]: { icon: Plus, color: "emerald" },
  [EActivityType.READ]: { icon: Eye, color: "slate" },
  [EActivityType.UPDATE]: { icon: Pencil, color: "sky" },
  [EActivityType.DELETE]: { icon: Trash2, color: "rose" },
  [EActivityType.LOGIN]: { icon: LogIn, color: "emerald" },
  [EActivityType.SIGNUP]: { icon: UserPlus, color: "emerald" },
  [EActivityType.LOGOUT]: { icon: LogOut, color: "slate" },
  [EActivityType.FORGOT_PASSWORD]: { icon: KeyRound, color: "amber" },
  [EActivityType.RESET_PASSWORD]: { icon: KeyRound, color: "amber" },
  [EActivityType.UPLOAD]: { icon: Upload, color: "sky" },
  [EActivityType.DOWNLOAD]: { icon: Download, color: "sky" },
  [EActivityType.EXPORT]: { icon: FileOutput, color: "violet" },
  [EActivityType.IMPORT]: { icon: FileInput, color: "violet" },
  [EActivityType.QUEUE_CREATE]: { icon: ListPlus, color: "purple" },
  [EActivityType.QUEUE_PAUSE]: { icon: PauseCircle, color: "purple" },
  [EActivityType.QUEUE_RESUME]: { icon: PlayCircle, color: "purple" },
  [EActivityType.QUEUE_CLEAN]: { icon: ListX, color: "purple" },
  [EActivityType.JOB_ADD]: { icon: ListChecks, color: "indigo" },
  [EActivityType.JOB_RETRY]: { icon: RotateCcw, color: "indigo" },
  [EActivityType.JOB_REMOVE]: { icon: Trash2, color: "indigo" },
  [EActivityType.JOB_COMPLETE]: { icon: CheckCircle2, color: "emerald" },
  [EActivityType.JOB_FAILED]: { icon: XCircle, color: "rose" },
  [EActivityType.ACTION_START]: { icon: PlayCircle, color: "indigo" },
  [EActivityType.ACTION_EXECUTE]: { icon: Zap, color: "indigo" },
  [EActivityType.ACTION_SUCCESS]: { icon: CheckCircle2, color: "emerald" },
  [EActivityType.ACTION_ERROR]: { icon: XCircle, color: "rose" },
};

const STATUS_BADGE: Record<
  EActivityStatus,
  { icon: LucideIcon; variant: "success" | "destructive" | "warning" }
> = {
  [EActivityStatus.SUCCESS]: { icon: CheckCircle2, variant: "success" },
  [EActivityStatus.FAILED]: { icon: XCircle, variant: "destructive" },
  [EActivityStatus.PENDING]: { icon: Clock, variant: "warning" },
};

function formatTypeLabel(type: string) {
  return type
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function formatRelativeTime(date: Date, locale: string) {
  const diffSec = Math.round((date.getTime() - Date.now()) / 1000);
  const divisions: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 60 * 60 * 24 * 365],
    ["month", 60 * 60 * 24 * 30],
    ["week", 60 * 60 * 24 * 7],
    ["day", 60 * 60 * 24],
    ["hour", 3600],
    ["minute", 60],
  ];
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  for (const [unit, secInUnit] of divisions) {
    if (Math.abs(diffSec) >= secInUnit) {
      return rtf.format(Math.round(diffSec / secInUnit), unit);
    }
  }
  return rtf.format(diffSec, "second");
}

function shortId(id: unknown) {
  return typeof id === "string" ? id.slice(0, 8) : null;
}

export function ActivityLogsList({
  data,
  isPending,
  isError,
  error,
  params,
  setParams,
}: QueryOpComponentProps) {
  const { t, intlLocale } = useI18n();
  const page = data as IPaginatedResponse<IActivityLog> | undefined;
  const rows = page?.data ?? [];
  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("activityLogs.loadFailed")
        : null;

  const activeStatus =
    typeof params.status === "string" ? params.status : "all";
  const activeType = typeof params.type === "string" ? params.type : "all";

  return (
    <Page
      title={t("activityLogs.title")}
      description={t("activityLogs.description")}
      actions={
        <Input
          className="w-48"
          placeholder={t("activityLogs.searchPlaceholder")}
          defaultValue={
            typeof params.search === "string" ? params.search : ""
          }
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            setParams({
              ...params,
              page: 1,
              search: (e.target as HTMLInputElement).value.trim() || undefined,
            });
          }}
        />
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/30 p-3">
          <Tabs
            value={activeStatus}
            onValueChange={(value) =>
              setParams({
                ...params,
                page: 1,
                status: value === "all" ? undefined : value,
              })
            }
          >
            <TabsList>
              <TabsTrigger value="all">
                {t("activityLogs.filters.all")}
              </TabsTrigger>
              {Object.values(EActivityStatus).map((status) => (
                <TabsTrigger key={status} value={status}>
                  {t(`activityLogs.status.${status}`)}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="outline" size="sm">
                {activeType === "all"
                  ? t("activityLogs.filters.allTypes")
                  : formatTypeLabel(activeType)}
                <ChevronDown className="size-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="max-h-80">
              <DropdownMenuRadioGroup
                value={activeType}
                onValueChange={(value) =>
                  setParams({
                    ...params,
                    page: 1,
                    type: value === "all" ? undefined : value,
                  })
                }
              >
                <DropdownMenuRadioItem value="all">
                  {t("activityLogs.filters.allTypes")}
                </DropdownMenuRadioItem>
                {Object.values(EActivityType).map((type) => (
                  <DropdownMenuRadioItem key={type} value={type}>
                    {formatTypeLabel(type)}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {isPending ? (
          <p className="text-sm text-muted-foreground">
            {t("activityLogs.loading")}
          </p>
        ) : null}
        {errorMessage ? (
          <p className="text-sm text-destructive">{errorMessage}</p>
        ) : null}

        <div className="relative flex flex-col">
          {rows.map((row, index) => {
            const typeMeta =
              ACTIVITY_TYPE_META[row.type] ??
              ({ icon: Zap, color: "slate" } as const);
            const Icon = typeMeta.icon;
            const statusMeta = STATUS_BADGE[row.status];
            const StatusIcon = statusMeta?.icon ?? Clock;
            const createdAt = row.createdAt ? new Date(row.createdAt) : null;
            const metadata = (row.metadata ?? {}) as Record<string, unknown>;
            const userId = shortId(metadata.userId);
            const businessId = shortId(metadata.businessId);
            const isLast = index === rows.length - 1;

            return (
              <div key={row.id} className="relative flex gap-4 pb-6">
                {!isLast ? (
                  <span
                    aria-hidden
                    className="absolute top-10 bottom-0 left-5 w-px bg-border"
                  />
                ) : null}
                <div
                  className={cn(
                    "relative z-10 flex size-10 shrink-0 items-center justify-center rounded-full ring-4 ring-background",
                    COLOR_CLASSES[typeMeta.color],
                  )}
                >
                  <Icon className="size-5" />
                </div>

                <div className="min-w-0 flex-1 rounded-xl border border-border bg-card p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {row.description}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {[row.method, row.endpoint].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge variant="outline">{formatTypeLabel(row.type)}</Badge>
                      {statusMeta ? (
                        <Badge variant={statusMeta.variant}>
                          <StatusIcon />
                          {t(`activityLogs.status.${row.status}`)}
                        </Badge>
                      ) : null}
                    </div>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    {createdAt ? (
                      <span title={createdAt.toLocaleString(intlLocale)}>
                        {formatRelativeTime(createdAt, intlLocale)}
                      </span>
                    ) : null}
                    {row.ipAddress ? <span>{row.ipAddress}</span> : null}
                    {row.statusCode ? <span>HTTP {row.statusCode}</span> : null}
                    {userId ? (
                      <span>
                        {t("activityLogs.fields.user")}: {userId}
                      </span>
                    ) : null}
                    {businessId ? (
                      <span>
                        {t("activityLogs.fields.business")}: {businessId}
                      </span>
                    ) : null}
                  </div>

                  {row.errorMessage ? (
                    <p className="mt-2 text-xs text-destructive">
                      {row.errorMessage}
                    </p>
                  ) : null}
                </div>
              </div>
            );
          })}

          {!isPending && !errorMessage && rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("activityLogs.empty")}
            </p>
          ) : null}
        </div>

        {page && page.lastPage > 1 ? (
          <div className="flex items-center gap-2">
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
              {t("common.actions.previous")}
            </Button>
            <span className="text-xs text-muted-foreground">
              {t("common.pagination.page", {
                page: page.page,
                last: page.lastPage,
              })}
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
              {t("common.actions.next")}
            </Button>
          </div>
        ) : null}
      </div>
    </Page>
  );
}
