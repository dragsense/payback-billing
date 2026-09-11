import { Button } from "~/components/ui/button";
import { ticketsListOps } from "~/features/tickets";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider, useOp } from "~/ops";

export function meta() {
  return [{ title: "Support tickets" }];
}

export default function TicketsPage() {
  const { t } = useI18n();
  const createOp = useOp(ticketsListOps, "createTicket");

  return (
    <Page
      title={t("tickets.title")}
      description={t("tickets.description")}
      actions={
        createOp.allowed ? (
          <Button type="button" onClick={() => createOp.open()}>
            {t("tickets.new")}
          </Button>
        ) : null
      }
    >
      <OpsProvider
        store={ticketsListOps}
        initialParams={{ listTickets: { page: 1 } }}
      >
        {({ components }) => components.listTickets}
      </OpsProvider>
    </Page>
  );
}
