import type { EContactStatus } from "@payback-billing/contracts";
import { Inbox, MessageSquare, PhoneCall } from "lucide-react";
import { pickDefined } from "~/lib/api";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { contactsService } from "../api";
import { ContactList } from "../list/contact-list";
import { contactKeys } from "../query-keys";

/** Website leads. Platform owner only — the route and the server are level-gated. */
const onSuccess = (_r: unknown, _v: unknown, ops: OpsBag) => {
  refetchOp(ops, "listContacts");
  invalidateQueriesKey(contactKeys.all);
};

/** Op params → the list query — shared by the list and its stats. */
const listQuery = (params: Record<string, unknown>) => ({
  page: Number(params.page ?? 1),
  limit: Number(params.limit ?? 20),
  search: typeof params.search === "string" ? params.search : undefined,
  status:
    typeof params.status === "string"
      ? (params.status as EContactStatus)
      : undefined,
  deleted: params.deleted === true || undefined,
  ...pickDefined(params, ["createdAt"]),
});

export const contactsOpsCore = {
  listContacts: {
    kind: "query" as const,
    initialParams: { page: 1, limit: 20 },
    queryKey: contactKeys.list,
    invalidateKey: contactKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      contactsService.list(listQuery(params)),
    stats: {
      fetch: (params: Record<string, unknown>) =>
        contactsService.getListStats(listQuery(params)),
      cards: [
        { key: "total", label: "listStats.leads", icon: MessageSquare },
        { key: "new", label: "listStats.newLeads", icon: Inbox },
        { key: "contacted", label: "listStats.contacted", icon: PhoneCall },
      ],
    },
    component: ContactList,
    auto: false,
  },
  updateContactStatus: {
    kind: "mutation" as const,
    mutate: (vars: unknown) => {
      const { id, status } = vars as { id: string; status: EContactStatus };
      return contactsService.update(id, { status });
    },
    auto: false,
    onSuccess,
  },
  deleteContact: {
    kind: "mutation" as const,
    mutate: (vars: unknown) => contactsService.remove((vars as { id: string }).id),
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess,
  },
  restoreContact: {
    kind: "mutation" as const,
    mutate: (vars: unknown) => contactsService.restore((vars as { id: string }).id),
    auto: false,
    onSuccess,
  },
} satisfies Record<string, OpConfig>;
