import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { Pencil, Send, Trash2 } from "lucide-react";
import {
  ETicketStatus,
  EUserLevels,
  type INotification,
  type IPaginatedResponse,
  type ITicket,
  type ITicketReply,
} from "@payback-billing/contracts";
import { RichTextContent } from "~/components/form-ui";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Textarea } from "~/components/ui/textarea";
import { APP_ROUTES } from "~/config/routes.config";
import { useSession } from "~/features/auth";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import { useNotificationSocket } from "~/hooks/use-notification-socket";
import { ticketKeys } from "../query-keys";
import { useLevelRoute } from "~/lib/level-route";
import { cn } from "~/lib/utils";
import {
  invalidateQueriesKey,
  useOp,
  type QueryOpComponentProps,
} from "~/ops";
import {
  TICKET_CATEGORY_KEYS,
  TICKET_PRIORITY_KEYS,
  TICKET_STATUS_KEYS,
  TICKET_STATUS_VARIANT,
} from "../labels";

const selectClass =
  "flex h-9 rounded-md border border-input bg-transparent px-3 py-1 text-sm";

export function TicketDetail({
  data,
  isPending,
  isError,
  error,
  store,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();
  const navigate = useNavigate();
  const toRoute = useLevelRoute();
  const session = useSession();
  const isPlatform = session?.user.level === EUserLevels.PLATFORM_OWNER;

  const update = useOp(store, "updateTicket");
  const remove = useOp(store, "deleteTicket");
  const repliesOp = useOp(store, "listTicketReplies");
  const reply = useOp(store, "createTicketReply");
  const removeReply = useOp(store, "deleteTicketReply");
  const [message, setMessage] = useState("");
  const [isInternal, setIsInternal] = useState(false);

  const ticket = data as ITicket | null | undefined;

  useEffect(() => {
    if (ticket?.id && repliesOp.kind === "query") {
      repliesOp.setParams({ ticketId: ticket.id });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticket?.id]);

  // Live: a reply from the other side arrives as a notification on this ticket.
  const ticketId = ticket?.id;
  const onNotification = useCallback(
    (notification: INotification) => {
      if (
        ticketId &&
        notification.entityType === "ticket" &&
        notification.metadata?.ticketId === ticketId
      ) {
        invalidateQueriesKey(ticketKeys.all);
      }
    },
    [ticketId],
  );
  useNotificationSocket({ onNotification });

  if (
    update.kind !== "mutation" ||
    remove.kind !== "mutation" ||
    reply.kind !== "mutation" ||
    removeReply.kind !== "mutation" ||
    repliesOp.kind !== "query"
  ) {
    return null;
  }

  if (isPending && !ticket) {
    return <p className="text-sm text-muted-foreground">{t("tickets.loading")}</p>;
  }
  if (isError || !ticket) {
    return (
      <p className="text-sm text-destructive">
        {isError && error instanceof Error ? error.message : t("tickets.notFound")}
      </p>
    );
  }

  const replies =
    (repliesOp.data as IPaginatedResponse<ITicketReply> | null | undefined)?.data ??
    [];

  const sendReply = async () => {
    const text = message.trim();
    if (!text) return;
    await reply.run({ ticketId: ticket.id, message: text, isInternal });
    setMessage("");
    setIsInternal(false);
  };

  const details: Array<[string, string]> = [
    [t("tickets.fields.priority"), t(TICKET_PRIORITY_KEYS[ticket.priority])],
    [t("tickets.fields.category"), t(TICKET_CATEGORY_KEYS[ticket.category])],
    [
      t("tickets.fields.createdBy"),
      ticket.createdBy?.email ?? t("common.status.dash"),
    ],
    [t("tickets.fields.createdAt"), formatDate(ticket.createdAt)],
  ];
  if (ticket.resolvedAt) {
    details.push([
      t("tickets.fields.resolvedAt"),
      formatDate(ticket.resolvedAt),
    ]);
  }
  if (ticket.closedAt) {
    details.push([t("tickets.fields.closedAt"), formatDate(ticket.closedAt)]);
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(14rem,18rem)_minmax(0,1fr)]">
      {/* Details: plain label / value rows — no boxes. */}
      <aside className="space-y-5 lg:border-e lg:pe-6">
        <div className="space-y-2">
          <Badge variant={TICKET_STATUS_VARIANT[ticket.status]}>
            {t(TICKET_STATUS_KEYS[ticket.status])}
          </Badge>
          <h2 className="font-heading text-lg leading-snug font-semibold">
            {ticket.title}
          </h2>
        </div>

        <dl className="divide-y text-sm">
          {details.map(([label, value]) => (
            <div
              key={label}
              className="flex items-baseline justify-between gap-4 py-2.5 first:pt-0"
            >
              <dt className="shrink-0 text-muted-foreground">{label}</dt>
              <dd
                className="min-w-0 truncate text-end font-medium"
                title={value}
              >
                {value}
              </dd>
            </div>
          ))}
        </dl>

        {isPlatform ? (
          <label className="grid gap-1.5 text-sm">
            <span className="text-muted-foreground">
              {t("tickets.changeStatus")}
            </span>
            <select
              className={selectClass}
              value={ticket.status}
              disabled={update.isPending}
              onChange={(e) =>
                void update
                  .run({ id: ticket.id, status: e.target.value as ETicketStatus })
                  .catch(() => {})
              }
            >
              {Object.values(ETicketStatus).map((status) => (
                <option key={status} value={status}>
                  {t(TICKET_STATUS_KEYS[status])}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => update.open(ticket)}
          >
            <Pencil className="size-3.5" />
            {t("common.actions.edit")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="text-destructive hover:text-destructive"
            disabled={remove.isPending}
            onClick={() =>
              void remove
                .run({ id: ticket.id })
                .then(() => navigate(toRoute(APP_ROUTES.TICKETS)))
                .catch(() => {})
            }
          >
            <Trash2 className="size-3.5" />
            {t("common.actions.delete")}
          </Button>
        </div>
      </aside>

      {/* The conversation: the request first, then replies, then the composer. */}
      <div className="min-w-0 space-y-6">
        {ticket.description ? (
          <section className="space-y-2">
            <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              {t("tickets.fields.description")}
            </h3>
            <RichTextContent html={ticket.description} />
          </section>
        ) : null}

        <section className="space-y-4">
          <h3 className="flex items-center gap-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            {t("tickets.replies.title")}
            <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium normal-case">
              {replies.length}
            </span>
          </h3>

          {replies.length === 0 ? (
            <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
              {t("tickets.replies.empty")}
            </p>
          ) : (
            <ol className="space-y-4">
              {replies.map((item) => {
                const mine = item.createdByUserId === session?.user.id;
                const author = item.createdBy?.email ?? t("common.status.dash");
                return (
                  <li key={item.id} className="flex gap-3">
                    <span
                      aria-hidden
                      className={cn(
                        "flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold uppercase",
                        mine
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      {author.charAt(0)}
                    </span>
                    <div
                      className={cn(
                        "min-w-0 flex-1 rounded-xl px-4 py-3",
                        item.isInternal
                          ? "bg-amber-500/10 ring-1 ring-amber-500/30"
                          : mine
                            ? "bg-primary/5"
                            : "bg-muted/50",
                      )}
                    >
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <p className="flex min-w-0 flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                          <span className="truncate font-medium text-foreground">
                            {author}
                          </span>
                          <span>{formatDate(item.createdAt)}</span>
                          {item.isInternal ? (
                            <Badge variant="warning">
                              {t("tickets.replies.internalBadge")}
                            </Badge>
                          ) : null}
                        </p>
                        {isPlatform || mine ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-6 shrink-0"
                            aria-label={t("common.actions.delete")}
                            onClick={() =>
                              void removeReply
                                .run({ id: item.id })
                                .catch(() => {})
                            }
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        ) : null}
                      </div>
                      <p className="text-sm whitespace-pre-wrap">
                        {item.message}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}

          <div className="rounded-xl border bg-card p-3 shadow-sm focus-within:ring-2 focus-within:ring-ring/40">
            <Textarea
              value={message}
              placeholder={t("tickets.replies.placeholder")}
              rows={3}
              className="resize-none border-0 bg-transparent p-1 shadow-none focus-visible:ring-0 dark:bg-transparent"
              onChange={(e) => setMessage(e.target.value)}
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t pt-2">
              {isPlatform ? (
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={isInternal}
                    onChange={(e) => setIsInternal(e.target.checked)}
                  />
                  {t("tickets.replies.internal")}
                </label>
              ) : (
                <span />
              )}
              <Button
                type="button"
                size="sm"
                disabled={!message.trim() || reply.isPending}
                onClick={() => void sendReply().catch(() => {})}
              >
                <Send className="size-3.5" />
                {reply.isPending
                  ? t("tickets.replies.sending")
                  : t("tickets.replies.send")}
              </Button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
