import {
  EActivityStatus,
  EActivityType,
  activityLogListQuerySchema,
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
  UserRound,
  XCircle,
  Zap,
  type LucideIcon,
} from "lucide-react";
import {
  ListPagination,
  Timeline,
  TimelineItem,
  type TimelineTone,
} from "~/components/layout-ui";
import { ListFilters } from "~/components/form-ui";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import { Tabs, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import { useOp, type QueryOpComponentProps } from "~/ops";
import { ACTIVITY_STATUS_VARIANT, formatActivityType } from "../labels";

const ACTIVITY_TYPE_META: Record<
  EActivityType,
  { icon: LucideIcon; tone: TimelineTone }
> = {
  [EActivityType.CREATE]: { icon: Plus, tone: "success" },
  [EActivityType.READ]: { icon: Eye, tone: "neutral" },
  [EActivityType.UPDATE]: { icon: Pencil, tone: "info" },
  [EActivityType.DELETE]: { icon: Trash2, tone: "danger" },
  [EActivityType.LOGIN]: { icon: LogIn, tone: "success" },
  [EActivityType.SIGNUP]: { icon: UserPlus, tone: "success" },
  [EActivityType.LOGOUT]: { icon: LogOut, tone: "neutral" },
  [EActivityType.FORGOT_PASSWORD]: { icon: KeyRound, tone: "warning" },
  [EActivityType.RESET_PASSWORD]: { icon: KeyRound, tone: "warning" },
  [EActivityType.UPLOAD]: { icon: Upload, tone: "info" },
  [EActivityType.DOWNLOAD]: { icon: Download, tone: "info" },
  [EActivityType.EXPORT]: { icon: FileOutput, tone: "primary" },
  [EActivityType.IMPORT]: { icon: FileInput, tone: "primary" },
  [EActivityType.QUEUE_CREATE]: { icon: ListPlus, tone: "primary" },
  [EActivityType.QUEUE_PAUSE]: { icon: PauseCircle, tone: "primary" },
  [EActivityType.QUEUE_RESUME]: { icon: PlayCircle, tone: "primary" },
  [EActivityType.QUEUE_CLEAN]: { icon: ListX, tone: "primary" },
  [EActivityType.JOB_ADD]: { icon: ListChecks, tone: "primary" },
  [EActivityType.JOB_RETRY]: { icon: RotateCcw, tone: "primary" },
  [EActivityType.JOB_REMOVE]: { icon: Trash2, tone: "primary" },
  [EActivityType.JOB_COMPLETE]: { icon: CheckCircle2, tone: "success" },
  [EActivityType.JOB_FAILED]: { icon: XCircle, tone: "danger" },
  [EActivityType.ACTION_START]: { icon: PlayCircle, tone: "primary" },
  [EActivityType.ACTION_EXECUTE]: { icon: Zap, tone: "primary" },
  [EActivityType.ACTION_SUCCESS]: { icon: CheckCircle2, tone: "success" },
  [EActivityType.ACTION_ERROR]: { icon: XCircle, tone: "danger" },
};

const STATUS_ICON: Record<EActivityStatus, LucideIcon> = {
  [EActivityStatus.SUCCESS]: CheckCircle2,
  [EActivityStatus.FAILED]: XCircle,
  [EActivityStatus.PENDING]: Clock,
};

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

/** Actor's display name — joined user first, short id as a fallback for unknown users. */
function actorLabel(row: IActivityLog, metadata: Record<string, unknown>) {
  const user = row.createdBy;
  if (user) {
    const name =
      user.fullName?.trim() ||
      [user.firstName, user.lastName].filter(Boolean).join(" ").trim();
    return { name: name || user.email, email: name ? user.email : null };
  }
  const id = shortId(row.createdByUserId ?? metadata.userId);
  return id ? { name: id, email: null } : null;
}

export function ActivityLogsList({
  data,
  isPending,
  isError,
  error,
  params,
  setParams,
  store,
}: QueryOpComponentProps) {
  const { t, intlLocale } = useI18n();
  const { formatDateTime } = useDateFormat();
  const detail = useOp(store, "getActivityLog");
  const openDetail = (row: IActivityLog) => {
    if (detail.kind === "query") detail.open({ id: row.id });
  };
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
    <>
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
                  : formatActivityType(activeType)}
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
                    {formatActivityType(type)}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Status and type live on the bar above; the rest come from the schema. */}
        <ListFilters
          schema={activityLogListQuerySchema}
          params={params}
          setParams={setParams}
          showTrashToggle={false}
          className="mb-0"
          names={["search", "method", "createdAt"]}
          fieldConfig={{
            search: {
              label: t("common.actions.search"),
              placeholder: t("activityLogs.searchPlaceholder"),
            },
            method: { label: t("activityLogs.view.method") },
            createdAt: { label: t("common.fields.createdAt") },
          }}
        />

        {errorMessage ? (
          <p className="text-sm text-destructive">{errorMessage}</p>
        ) : null}

        <Timeline
          variant="card"
          isPending={isPending}
          isEmpty={rows.length === 0}
          emptyText={errorMessage ? undefined : t("activityLogs.empty")}
        >
          {rows.map((row) => {
            const typeMeta =
              ACTIVITY_TYPE_META[row.type] ??
              ({ icon: Zap, tone: "neutral" } as const);
            const statusVariant = ACTIVITY_STATUS_VARIANT[row.status];
            const StatusIcon = STATUS_ICON[row.status] ?? Clock;
            const createdAt = row.createdAt ? new Date(row.createdAt) : null;
            const metadata = (row.metadata ?? {}) as Record<string, unknown>;
            const actor = actorLabel(row, metadata);
            const businessId = shortId(metadata.businessId);

            return (
              <TimelineItem
                key={row.id}
                tone={typeMeta.tone}
                icon={typeMeta.icon}
                title={row.description}
                subtitle={[row.method, row.endpoint].filter(Boolean).join(" · ")}
                aside={
                  <>
                    <Badge variant="outline">{formatActivityType(row.type)}</Badge>
                    {statusVariant ? (
                      <Badge variant={statusVariant}>
                        <StatusIcon />
                        {t(`activityLogs.status.${row.status}`)}
                      </Badge>
                    ) : null}
                  </>
                }
                time={createdAt ? formatRelativeTime(createdAt, intlLocale) : undefined}
                timeTitle={createdAt ? formatDateTime(createdAt) : undefined}
                onClick={() => openDetail(row)}
                actionLabel={t("activityLogs.view.open")}
              >
                {row.ipAddress ? <span>{row.ipAddress}</span> : null}
                {row.statusCode ? <span>HTTP {row.statusCode}</span> : null}
                {actor ? (
                  <span className="inline-flex items-center gap-1.5">
                    <UserRound className="size-3.5" />
                    <span className="font-medium text-foreground">
                      {actor.name}
                    </span>
                    {actor.email ? <span>{actor.email}</span> : null}
                  </span>
                ) : null}
                {businessId ? (
                  <span>
                    {t("activityLogs.fields.business")}: {businessId}
                  </span>
                ) : null}
                {row.errorMessage ? (
                  <span className="basis-full text-destructive">
                    {row.errorMessage}
                  </span>
                ) : null}
              </TimelineItem>
            );
          })}
        </Timeline>

        {page ? (
          <ListPagination
            className="flex items-center gap-2"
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
      </div>
    </>
  );
}
