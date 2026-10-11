/**
 * Ops store system — Zustand packs for queries/mutations without prop trees.
 *
 * Per-op `auto` (default false):
 *   auto: true  → OpsProvider always mounts component (modals)
 *   auto: false → place via children({ components })
 *
 * Compose feature catalogs into packs:
 *   pickOps(taskOpsCore, ["createTask", "viewTask"])
 *   pickOps(taskOpsCore, {
 *     createTask: {
 *       onSuccess: composeSuccess(
 *         taskOpsCore.createTask.onSuccess,
 *         (_r, _v, ops) => refetchOp(ops, "listUsers"),
 *       ),
 *     },
 *     viewTask: true,
 *   })
 *
 * A feature that owns a UI block exports a **bundle** from its ops folder
 * (`ops/bundles.ts`) — the block's own ops plus the ops its modals depend on:
 *   billingsForRecipientOps()            // list + row actions + form deps
 *   businessSubscriptionSectionOps(onChange)  // + the plan picker
 * Host pages list the bundle instead of picking another module's ops
 * directly. Rule of thumb: a page only picks an op it uses itself; an op used
 * inside another feature's component travels with that feature's bundle.
 *
 * Give createOps a *list* of maps, not one spread object — the list goes
 * through mergeOps, so an op registered twice under two different configs is
 * reported instead of silently overwritten:
 *   ops: [
 *     pickOps(businessOpsCore, ["getBusiness"]),
 *     billingsForRecipientOps(),
 *   ]
 *
 * Validation schemas live on SchemaForm / contracts — not on ops.
 *
 * Form pickers: mount an op as a control with optional `field`:
 *   <OpsComponent store={store} name="listUsersDropdown" field={{ value, onChange, … }} />
 *
 * @example
 * createTask: { kind: "mutation", component: Modal, auto: true }
 * listTasks:  { kind: "query", component: List }
 *
 * <OpsProvider store={tasksOps}>
 *   {({ components }) => components.listTasks}
 * </OpsProvider>
 *
 * Seed query params from the route (applied before first fetch):
 * <OpsProvider
 *   store={customerDetailOps}
 *   initialParams={{ getCustomer: { id }, listOrders: { customerId: id } }}
 * />
 */
export {
  createOps,
  queryKey,
  packQueryKey,
  resolveOpQueryKey,
  resolveOpInvalidateKey,
  normalizeConfirmConfig,
  resolveConfirmText,
  type CreateOpsConfig,
  type OpConfig,
  type QueryOpConfig,
  type MutationOpConfig,
  type MutationConfirmConfig,
  type OpConfirmProps,
  type QueryOpComponentProps,
  type MutationOpComponentProps,
  type OpFieldProps,
  type OpStatCard,
  type OpStatsConfig,
  type OpsMapInput,
  type OpsStore,
  type OpsStoreState,
  type OpsBag,
  type QueryOpHandle,
  type MutationOpHandle,
  type OpPermission,
  type QueryOpQueryOptions,
  type MutationOpMutationOptions,
} from "./create-ops";
export { patchOp, pickOps, mergeOps, refetchOp, invalidateQueriesKey, refreshDomain, composeSuccess } from "./compose";
export {
  OpsProvider,
  OpsComponent,
  type OpsProviderProps,
  type OpsRenderCtx,
} from "./provider";
export { DefaultOpConfirm } from "./confirm";
export { useOp, useMaybeOp, useOps, type OpView } from "./hooks";
