import { useQueryClient } from "@tanstack/react-query";
import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  type ComponentType,
  type MutableRefObject,
  type ReactNode,
} from "react";
import { useApiMutationKeyed, useApiQueryKeyed, useConfirm, useI18n } from "~/hooks";
import type {
  MutationOpComponentProps,
  MutationOpConfig,
  MutationOpHandle,
  OpsBag,
  OpsStore,
  QueryOpComponentProps,
  QueryOpConfig,
  QueryOpHandle,
} from "../create-ops";
import {
  normalizeConfirmConfig,
  resolveOpInvalidateKey,
  resolveOpQueryKey,
  resolveConfirmText,
} from "../create-ops";
import { useOp } from "../hooks";
import { isOpAllowed } from "../op-permission";
import { notify } from "~/components/layout-ui/toast";

type RunHandlers = {
  onSuccess?: (result: unknown, vars: unknown, ops: OpsBag) => void;
  onError?: (error: Error, vars: unknown, ops: OpsBag) => void;
};

type RunFn = (
  vars: unknown,
  params?: unknown,
  handlers?: RunHandlers,
) => Promise<unknown>;

/** Place op UIs freely (two columns, sections, …) — like SchemaForm `fields`. */
export type OpsRenderCtx = {
  /**
   * Op name → node for ops with a `component`.
   * Prefer placing **non-`auto`** ones here; `auto: true` ops are mounted for you.
   */
  components: Record<string, ReactNode>;
  store: OpsStore;
};

export type OpsProviderProps = {
  store: OpsStore;
  /**
   * Per-op param seed applied before the first query fetch
   * (route ids, scoped filters, …). Merged onto each op’s `initialParams`.
   *
   * @example
   * initialParams={{ getCustomer: { id }, listOrders: { customerId: id } }}
   */
  initialParams?: Record<string, Record<string, unknown>>;
  /**
   * Custom layout for non-auto op UIs (lists, page blocks).
   * Ops with `auto: true` always mount regardless.
   */
  children?: (ctx: OpsRenderCtx) => ReactNode;
};

/**
 * Wires React Query + confirms into an ops store.
 *
 * Per-op `auto` (default false):
 *   createTask: { component: Modal, auto: true }  // mounts with provider
 *   listTasks:  { component: List }               // place via children
 *
 * @example
 * // list placed here; createTask modal auto-mounted
 * <OpsProvider store={tasksOps}>
 *   {({ components }) => components.listTasks}
 * </OpsProvider>
 *
 * // RQ + auto modals only (page body is yours)
 * <OpsProvider store={tasksOps} />
 * <CreateTask />
 *
 * // Seed query params from the route before first fetch
 * <OpsProvider
 *   store={customerDetailOps}
 *   initialParams={{ getCustomer: { id }, listOrders: { customerId: id } }}
 * />
 */
export function OpsProvider({
  store,
  initialParams,
  children,
}: OpsProviderProps) {
  const qc = useQueryClient();
  const { t } = useI18n();
  const runFns = useRef<Record<string, RunFn>>({});
  const seededRef = useRef<string | null>(null);
  const { confirm, ConfirmDialog } = useConfirm();
  const confirmRef = useRef(confirm);
  confirmRef.current = confirm;

  // Sync before QueryBridge reads params / fires the first fetch.
  applyProviderInitialParams(store, initialParams, seededRef);

  const opsConfig = store.config.ops;
  const opNames = useMemo(() => Object.keys(opsConfig), [opsConfig]);

  const opsBag = useMemo(() => {
    const bag = {} as OpsBag;
    for (const name of opNames) {
      const def = opsConfig[name];
      if (def.kind === "query") {
        bag[name] = {
          kind: "query",
          get data() {
            const params = store.getState().params[name] ?? {};
            const payload =
              store.getState().ui.open === name
                ? store.getState().ui.payload
                : undefined;
            return qc.getQueryData(
              resolveOpQueryKey(store.id, name, def, params, payload),
            );
          },
          get error() {
            const params = store.getState().params[name] ?? {};
            const payload =
              store.getState().ui.open === name
                ? store.getState().ui.payload
                : undefined;
            const st = qc.getQueryState(
              resolveOpQueryKey(store.id, name, def, params, payload),
            );
            return st?.error instanceof Error ? st.error : null;
          },
          get isPending() {
            const params = store.getState().params[name] ?? {};
            const payload =
              store.getState().ui.open === name
                ? store.getState().ui.payload
                : undefined;
            const st = qc.getQueryState(
              resolveOpQueryKey(store.id, name, def, params, payload),
            );
            if (!st) return true;
            return st.status === "pending";
          },
          get isError() {
            const params = store.getState().params[name] ?? {};
            const payload =
              store.getState().ui.open === name
                ? store.getState().ui.payload
                : undefined;
            const st = qc.getQueryState(
              resolveOpQueryKey(store.id, name, def, params, payload),
            );
            return st?.status === "error";
          },
          get params() {
            return store.getState().params[name] ?? {};
          },
          setParams: (patch) => store.getState().setParams(name, patch),
          refetch: async () => {
            if (!isOpAllowed(qc, def)) return undefined;
            await qc.invalidateQueries({
              queryKey: resolveOpInvalidateKey(store.id, name, def),
            });
          },
          get isOpen() {
            return store.getState().ui.open === name;
          },
          get payload() {
            return store.getState().ui.open === name
              ? store.getState().ui.payload
              : null;
          },
          open: (payload, params) => {
            if (!isOpAllowed(qc, def)) return;
            if (params && Object.keys(params).length > 0) {
              store.getState().setParams(name, params);
            }
            store.getState().open(name, payload);
          },
          close: () => {
            if (store.getState().ui.open === name) store.getState().close();
          },
        } satisfies QueryOpHandle;
      } else {
        bag[name] = {
          kind: "mutation",
          get isPending() {
            return store.getState().mutation[name]?.isPending ?? false;
          },
          get isError() {
            return store.getState().mutation[name]?.isError ?? false;
          },
          get error() {
            return store.getState().mutation[name]?.error ?? null;
          },
          get isOpen() {
            return store.getState().ui.open === name;
          },
          get payload() {
            return store.getState().ui.open === name
              ? store.getState().ui.payload
              : null;
          },
          open: (payload) => {
            if (!isOpAllowed(qc, def)) return;
            store.getState().open(name, payload);
          },
          close: () => {
            if (store.getState().ui.open === name) store.getState().close();
          },
          run: (vars, params, handlers) => {
            if (!isOpAllowed(qc, def)) {
              return Promise.reject(new Error("Not allowed"));
            }
            const confirmConfig = normalizeConfirmConfig(def.confirm);
            const needsConfirm =
              confirmConfig != null &&
              (confirmConfig.when?.(vars) ?? true);
            if (needsConfirm && confirmConfig) {
              return new Promise((resolve, reject) => {
                confirmRef.current(
                  {
                    title: resolveConfirmText(
                      confirmConfig.title,
                      vars,
                      t("common.confirm.title"),
                    ),
                    description: resolveConfirmText(
                      confirmConfig.description,
                      vars,
                      t("common.confirm.irreversible"),
                    ),
                    confirmLabel: resolveConfirmText(
                      confirmConfig.confirmLabel,
                      vars,
                      t("common.actions.confirm"),
                    ),
                    cancelLabel:
                      confirmConfig.cancelLabel ?? t("common.actions.cancel"),
                    tone: confirmConfig.tone ?? "destructive",
                  },
                  async () => {
                    const fn = runFns.current[name];
                    if (!fn) {
                      throw new Error(
                        `OpsProvider not mounted for mutation "${name}"`,
                      );
                    }
                    resolve(await fn(vars, params, handlers));
                  },
                  () => reject(new Error("Confirm cancelled")),
                );
              });
            }
            const fn = runFns.current[name];
            if (!fn) {
              return Promise.reject(
                new Error(`OpsProvider not mounted for mutation "${name}"`),
              );
            }
            return fn(vars, params, handlers);
          },
        } satisfies MutationOpHandle;
      }
    }
    return bag;
  }, [opNames, opsConfig, store, qc, t]);

  useEffect(() => {
    store.getState()._setOps(opsBag);
  }, [opsBag, store]);

  /** All op components (for manual layout). */
  const components = useMemo(() => {
    const map: Record<string, ReactNode> = {};
    for (const name of opNames) {
      const def = opsConfig[name];
      if (!def.component) continue;
      map[name] = (
        <OpsComponent
          key={name}
          store={store}
          name={name}
          Component={
            def.component as ComponentType<
              QueryOpComponentProps | MutationOpComponentProps
            >
          }
        />
      );
    }
    return map;
  }, [opNames, opsConfig, store]);

  /** Ops with `auto: true` — always mounted when allowed. */
  const autoNodes = useMemo(() => {
    return opNames
      .filter((name) => {
        const def = opsConfig[name];
        return Boolean(def.component && def.auto && isOpAllowed(qc, def));
      })
      .map((name) => (
        <Fragment key={`auto-${name}`}>{components[name]}</Fragment>
      ));
  }, [opNames, opsConfig, components]);

  const ctx: OpsRenderCtx = { components, store };

  return (
    <>
      {opNames.map((name) => {
        const def = store.config.ops[name];
        if (!isOpAllowed(qc, def)) return null;
        if (def.kind === "query") {
          return (
            <QueryBridge
              key={name}
              store={store}
              name={name}
              op={def}
              opsBag={opsBag}
            />
          );
        }
        return (
          <MutationBridge
            key={name}
            store={store}
            name={name}
            op={def}
            opsBag={opsBag}
            runFns={runFns}
          />
        );
      })}
      {autoNodes}
      {typeof children === "function" ? children(ctx) : null}
      <ConfirmDialog />
    </>
  );
}

/**
 * Mount one op’s `component` with live props.
 * Use when you already know the op name outside a render-map.
 */
export function OpsComponent({
  store,
  name,
  Component: ComponentProp,
  field,
  componentProps,
}: {
  store: OpsStore;
  name: string;
  /** Defaults to `store.config.ops[name].component`. */
  Component?: ComponentType<QueryOpComponentProps | MutationOpComponentProps>;
  /** Form binding — passed through as `field` on the op component. */
  field?: QueryOpComponentProps["field"];
  /**
   * Props for the mounted component itself — a picker's extra commands, the
   * query params a dependent picker should narrow by, anything that component
   * documents.
   *
   * Spread over the op's own props, and deliberately untyped here: `~/ops` has
   * no business enumerating the props of every component that might be mounted,
   * and these are not form bindings, so they do not belong on `field`.
   */
  componentProps?: Record<string, unknown>;
}) {
  const def = store.config.ops[name];
  const Component =
    ComponentProp ??
    (def?.component as
      | ComponentType<QueryOpComponentProps | MutationOpComponentProps>
      | undefined);

  if (!Component) return null;

  return (
    <OpComponentHost
      store={store}
      name={name}
      Component={Component}
      field={field}
      componentProps={componentProps}
    />
  );
}

/** Subscribe to one op and pass only its live fields (+ store) into the UI. */
function OpComponentHost({
  store,
  name,
  Component,
  field,
  componentProps,
}: {
  store: OpsStore;
  name: string;
  Component: ComponentType<QueryOpComponentProps | MutationOpComponentProps>;
  field?: QueryOpComponentProps["field"];
  componentProps?: Record<string, unknown>;
}) {
  const op = useOp(store, name);

  if (!op.allowed) return null;

  if (op.kind === "query") {
    const props: QueryOpComponentProps = {
      store,
      data: op.data,
      error: op.error,
      isPending: op.isPending,
      isError: op.isError,
      params: op.params,
      setParams: op.setParams,
      refetch: op.refetch,
      isOpen: op.isOpen,
      payload: op.payload,
      open: op.open,
      close: op.close,
      field,
    };
    return <Component {...props} {...componentProps} />;
  }

  const props: MutationOpComponentProps = {
    store,
    isPending: op.isPending,
    isError: op.isError,
    error: op.error,
    isOpen: op.isOpen,
    payload: op.payload,
    open: op.open,
    close: op.close,
    run: op.run,
    submit: op.submit,
    field,
  };
  return <Component {...props} {...componentProps} />;
}

/** Merge provider `initialParams` into the store once per signature. */
function applyProviderInitialParams(
  store: OpsStore,
  initialParams: Record<string, Record<string, unknown>> | undefined,
  seededRef: MutableRefObject<string | null>,
) {
  if (!initialParams) return;
  const signature = JSON.stringify(initialParams);
  if (seededRef.current === signature) return;
  seededRef.current = signature;
  for (const [name, patch] of Object.entries(initialParams)) {
    const def = store.config.ops[name];
    if (!def || def.kind !== "query") continue;
    store.getState().setParams(name, patch);
  }
}

function QueryBridge({
  store,
  name,
  op,
  opsBag,
}: {
  store: OpsStore;
  name: string;
  op: QueryOpConfig;
  opsBag: OpsBag;
}) {
  const qc = useQueryClient();
  const params = store((s) => s.params[name] ?? {});
  const payload = store((s) =>
    s.ui.open === name ? s.ui.payload : undefined,
  );
  const successRef = useRef(op.onSuccess);
  const errorRef = useRef(op.onError);
  successRef.current = op.onSuccess;
  errorRef.current = op.onError;
  const opsRef = useRef(opsBag);
  opsRef.current = opsBag;

  const cacheKey = useMemo(
    () => resolveOpQueryKey(store.id, name, op, params, payload),
    [store.id, name, op, params, payload],
  );

  useApiQueryKeyed(
    cacheKey,
    async () => {
      try {
        const result = await op.fetch(params, payload);
        successRef.current?.(result, params, opsRef.current);
        return result;
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));
        errorRef.current?.(error, params, opsRef.current);
        throw error;
      }
    },
    {
      ...op.queryOptions,
      enabled:
        isOpAllowed(qc, op) && (op.queryOptions?.enabled ?? true),
    },
  );

  return null;
}

function MutationBridge({
  store,
  name,
  op,
  opsBag,
  runFns,
}: {
  store: OpsStore;
  name: string;
  op: MutationOpConfig;
  opsBag: OpsBag;
  runFns: MutableRefObject<Record<string, RunFn>>;
}) {
  const successRef = useRef(op.onSuccess);
  const errorRef = useRef(op.onError);
  successRef.current = op.onSuccess;
  errorRef.current = op.onError;
  const opsRef = useRef(opsBag);
  opsRef.current = opsBag;
  const toastRef = useRef(op.toast);
  toastRef.current = op.toast;
  const { t } = useI18n();
  const tRef = useRef(t as Translate);
  tRef.current = t as Translate;

  const mutation = useApiMutationKeyed(
    [store.id, name],
    async ({
      vars,
      params,
    }: {
      vars: unknown;
      params?: unknown;
    }) => op.mutate(vars, params),
    op.mutationOptions,
  );

  useEffect(() => {
    store.getState()._patchMutation(name, {
      isPending: mutation.isPending,
      isError: mutation.isError,
      error: mutation.error instanceof Error ? mutation.error : null,
    });
  }, [store, name, mutation.isPending, mutation.isError, mutation.error]);

  useEffect(() => {
    runFns.current[name] = async (vars, params, handlers) => {
      try {
        const result = await mutation.mutateAsync({ vars, params });
        successRef.current?.(result, vars, opsRef.current);
        handlers?.onSuccess?.(result, vars, opsRef.current);
        const success = successToast(name, toastRef.current, tRef.current);
        if (success) notify.success(success);
        return result;
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));
        const failure = errorToast(error, toastRef.current, tRef.current);
        if (failure) notify.error(failure);
        errorRef.current?.(error, vars, opsRef.current);
        handlers?.onError?.(error, vars, opsRef.current);
        throw error;
      }
    };
    return () => {
      delete runFns.current[name];
    };
  }, [mutation, name, runFns]);

  return null;
}

type Translate = (key: string) => string;

/** Op-name prefix → `common.toast.*` key for the default success message. */
const SUCCESS_TOAST_BY_PREFIX: [prefix: string, key: string][] = [
  ["create", "created"],
  ["update", "updated"],
  ["change", "updated"],
  ["set", "updated"],
  ["reset", "updated"],
  ["adjust", "updated"],
  ["delete", "deleted"],
  ["remove", "deleted"],
  ["restore", "restored"],
  ["deactivate", "deactivated"],
  ["activate", "activated"],
  ["cancel", "cancelled"],
  ["suspend", "suspended"],
  ["send", "sent"],
  ["duplicate", "duplicated"],
  ["import", "imported"],
  ["upload", "uploaded"],
  ["pay", "paid"],
  ["refund", "refunded"],
  ["revoke", "revoked"],
];

/** Success message for a finished mutation, or `null` for none. */
function successToast(
  name: string,
  toast: MutationOpConfig["toast"],
  t: Translate,
): string | null {
  if (toast === false || toast?.success === false) return null;
  if (toast?.success) return t(toast.success);
  // Whole-word prefix only: `setUserPassword` matches, `settings` does not.
  const match = SUCCESS_TOAST_BY_PREFIX.find(
    ([prefix]) =>
      name.startsWith(prefix) && /[A-Z]/.test(name.charAt(prefix.length)),
  );
  return match ? t(`common.toast.${match[1]}`) : null;
}

/** Error message for a failed mutation — server message first. */
function errorToast(
  error: Error,
  toast: MutationOpConfig["toast"],
  t: Translate,
): string | null {
  if (toast === false || toast?.error === false) return null;
  return error.message || t(toast?.error || "common.toast.error");
}
