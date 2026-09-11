import { useParams } from "react-router";
import type { ITicket } from "@payback-billing/contracts";
import { ticketDetailOps } from "~/features/tickets";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Support ticket" }];
}

export default function TicketDetailPage() {
  const { id = "" } = useParams<{ id: string }>();
  const { t } = useI18n();
  const getTicket = useOp(ticketDetailOps, "getTicket");
  const ticket =
    getTicket.kind === "query"
      ? (getTicket.data as ITicket | null | undefined)
      : undefined;

  return (
    <Page title={ticket?.title ?? t("tickets.title")}>
      <OpsProvider
        store={ticketDetailOps}
        initialParams={{
          getTicket: { id },
          listTicketReplies: { ticketId: id },
        }}
      >
        {({ components }) => components.getTicket}
      </OpsProvider>
    </Page>
  );
}
