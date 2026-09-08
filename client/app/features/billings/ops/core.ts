import {
  EPermissionAction,
  EResource,
  type TCreateBillingBackupData,
  type TCreateBillingData,
} from "@payback-billing/contracts";
import {
  invalidateQueriesKey,
  refetchOp,
  type OpConfig,
  type OpsBag,
} from "~/ops";
import { billingBackupsService, billingsService } from "../api";
import { BillingFormModal } from "../form/billing-form-modal";
import { ImportBillingsModal } from "../form/import-billings-modal";
import { BillingBackupsPanel } from "../view/billing-backups-panel";
import { BillingsList } from "../list/billings-list";
import { billingBackupKeys, billingKeys } from "../query-keys";

export const billingsOpsCore = {
  listBillings: {
    kind: "query" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.READ,
    },
    initialParams: { page: 1, limit: 30 },
    queryKey: billingKeys.list,
    invalidateKey: billingKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      billingsService.list({
        page: Number(params.page ?? 1),
        limit: Number(params.limit ?? 30),
        search:
          typeof params.search === "string" ? params.search : undefined,
        status:
          typeof params.status === "string"
            ? (params.status as never)
            : undefined,
      }),
    component: BillingsList,
    auto: false,
  },
  createBilling: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.CREATE,
    },
    mutate: (body: unknown) =>
      billingsService.create(body as TCreateBillingData),
    component: BillingFormModal,
    auto: true,
    onSuccess: (_r: unknown, _v: unknown, ops: OpsBag) => {
      refetchOp(ops, "listBillings");
      invalidateQueriesKey(billingKeys.lists());
    },
  },
  /** `POST /billings/import/excel` — multipart, so `mutate` takes `{ file, createClient }`. */
  importBillingsExcel: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.CREATE,
    },
    mutate: (vars: unknown) => {
      const { file, createClient, integrationType } = vars as {
        file: File;
        createClient?: boolean;
        integrationType?: string;
      };
      return billingsService.importExcel(file, {
        createClient,
        integrationType,
      });
    },
    component: ImportBillingsModal,
    auto: true,
    onSuccess: () => invalidateQueriesKey(billingKeys.all),
  },
  listBillingBackups: {
    kind: "query" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.READ,
    },
    initialParams: { page: 1, limit: 10 },
    queryKey: billingBackupKeys.list,
    invalidateKey: billingBackupKeys.lists(),
    fetch: (params: Record<string, unknown>) =>
      billingBackupsService.list({
        page: Number(params.page ?? 1),
        limit: Number(params.limit ?? 10),
      }),
    component: BillingBackupsPanel,
    auto: false,
  },
  createBillingBackup: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.CREATE,
    },
    mutate: (vars: unknown) =>
      billingBackupsService.create((vars ?? {}) as TCreateBillingBackupData),
    auto: false,
    onSuccess: (_r: unknown, _v: unknown, ops: OpsBag) => {
      refetchOp(ops, "listBillingBackups");
    },
  },
  deleteBillingBackup: {
    kind: "mutation" as const,
    permission: {
      resource: EResource.BILLINGS,
      action: EPermissionAction.DELETE,
    },
    mutate: (vars: unknown) => {
      const { id } = vars as { id: string };
      return billingBackupsService.remove(id);
    },
    confirm: { tone: "destructive" as const },
    auto: false,
    onSuccess: (_r: unknown, _v: unknown, ops: OpsBag) => {
      refetchOp(ops, "listBillingBackups");
    },
  },
} satisfies Record<string, OpConfig>;
