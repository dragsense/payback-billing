import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { Pencil, Trash2 } from "lucide-react";
import {
  ETicketStatus,
  EUserLevels,
  type IPaginatedResponse,
  type ITicket,
  type ITicketReply,
} from "@payback-billing/contracts";
import { RichTextContent } from "~/components/form-ui";
import { CardPanel, DetailStat } from "~/components/layout-ui";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Textarea } from "~/components/ui/textarea";
import { APP_ROUTES } from "~/config/routes.config";
import { useSession } from "~/features/auth";
import { useDateFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import { useLevelRoute } from "~/lib/level-route";
import { useOp, type QueryOpComponentProps } from "~/ops";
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

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(16rem,20rem)_minmax(0,1fr)]">
      <aside className="space-y-4 rounded-xl border border-border/70 bg-muted/20 p-4">
        <div className="space-y-1">
          <p className="font-medium">{ticket.title}</p>
          <Badge variant={TICKET_STATUS_VARIANT[ticket.status]}>
            {t(TICKET_STATUS_KEYS[ticket.status])}
          </Badge>
        </div>
        <div className="grid grid-cols-2 gap-2 border-t border-border/60 pt-3">
          <DetailStat
            label={t("tickets.fields.priority")}
            value={t(TICKET_PRIORITY_KEYS[ticket.priority])}
          />
          <DetailStat
            label={t("tickets.fields.category")}
            value={t(TICKET_CATEGORY_KEYS[ticket.category])}
          />
          <DetailStat
            label={t("tickets.fields.createdAt")}
            value={formatDate(ticket.createdAt)}
          />
          <DetailStat
            label={t("tickets.fields.createdBy")}
            value={ticket.createdBy?.email ?? t("common.status.dash")}
          />
          {ticket.resolvedAt ? (
            <DetailStat
              label={t("tickets.fields.resolvedAt")}
              value={formatDate(ticket.resolvedAt)}
            />
          ) : null}
          {ticket.closedAt ? (
            <DetailStat
              label={t("tickets.fields.closedAt")}
              value={formatDate(ticket.closedAt)}
            />
          ) : null}
        </div>

        {isPlatform ? (
          <label className="grid gap-1 border-t border-border/60 pt-3 text-sm">
            <span className="text-xs text-muted-foreground">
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

        <div className="flex flex-wrap gap-2 border-t border-border/60 pt-3">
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
            variant="destructive"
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

      <div className="min-w-0 space-y-6">
        {ticket.description ? (
          <CardPanel title={t("tickets.fields.description")}>
            <RichTextContent html={ticket.description} />
          </CardPanel>
        ) : null}

        <CardPanel title={t("tickets.replies.title")}>
          <div className="space-y-3">
            {replies.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("tickets.replies.empty")}</p>
            ) : (
              replies.map((item) => {
                const mine = item.createdByUserId === session?.user.id;
                return (
                  <div
                    key={item.id}
                    className={
                      item.isInternal
                        ? "rounded-lg border border-amber-500/40 bg-amber-500/5 p-3"
                        : "rounded-lg border p-3"
                    }
                  >
                    <div className="mb-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span>
                        {item.createdBy?.email ?? t("common.status.dash")} ·{" "}
                        {formatDate(item.createdAt)}
                        {item.isInternal ? (
                          <Badge variant="warning" className="ml-2">
                            {t("tickets.replies.internalBadge")}
                          </Badge>
                        ) : null}
                      </span>
                      {isPlatform || mine ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-6"
                          aria-label={t("common.actions.delete")}
                          onClick={() =>
                            void removeReply.run({ id: item.id }).catch(() => {})
                          }
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      ) : null}
                    </div>
                    <p className="text-sm whitespace-pre-wrap">{item.message}</p>
                  </div>
                );
              })
            )}

            <div className="grid gap-2 border-t pt-3">
              <Textarea
                value={message}
                placeholder={t("tickets.replies.placeholder")}
                rows={3}
                onChange={(e) => setMessage(e.target.value)}
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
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
                  {reply.isPending ? t("tickets.replies.sending") : t("tickets.replies.send")}
                </Button>
              </div>
            </div>
          </div>
        </CardPanel>
      </div>
    </div>
  );
}
