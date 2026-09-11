import { useEffect } from "react";
import {
  activateClientSubscriptionSchema,
  type IClient,
  type IClientSubscriptionPlan,
  type IPaginatedResponse,
} from "@payback-billing/contracts";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { Switch } from "~/components/ui/switch";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import { ClientSubscriptionPlanCards } from "~/features/client-subscription-plan";
import { useOp, type MutationOpComponentProps } from "~/ops";

/** Supplies the client dropdown when the caller has no `clientId`. */
const CLIENT_LIST_OP = "listClients";

/** Plans for the cards — picked from client-subscription-plan into the store. */
const PLANS_OP = "listClientSubscriptionPlanOptions";

type AssignPayload = {
  clientId?: string;
  /** Pre-selected plan when re-activating an existing subscription. */
  clientSubscriptionId?: string;
};

type ClientOption = { label: string; value: string };

/**
 * Activate a plan for a client. A client may hold several subscriptions; the
 * (client, plan) row is re-activated if it exists, otherwise created.
 *
 * The modal shapes itself from what the caller gives it:
 * - `clientId` on the payload → use it directly, no picker.
 * - no `clientId`, but the page's ops include `listClients` → ask which client.
 * - neither → say so, rather than submitting without a client.
 */
export function AssignSubscriptionModal(props: MutationOpComponentProps) {
  const { t } = useI18n();
  const { isOpen, payload, isError, error, close, store } = props;
  const clientId = (payload as AssignPayload | null)?.clientId ?? "";

  // Plain object lookup, so an absent op is a branch rather than a throw.
  const hasClientList = Boolean(store.config.ops[CLIENT_LIST_OP]);

  if (!isOpen) return null;

  return (
    <Modal
      open={isOpen}
      title={t("clientSubscriptions.assign.title")}
      description={t("clientSubscriptions.assign.description")}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("clientSubscriptions.assign.failed")
          : null
      }
      footer={
        clientId || hasClientList ? (
          <>
            <Button type="button" variant="outline" onClick={close}>
              {t("common.actions.cancel")}
            </Button>
            <Button
              type="submit"
              form="assign-sub-form"
              disabled={props.isPending}
            >
              {props.isPending
                ? t("clientSubscriptions.assign.submitting")
                : t("clientSubscriptions.assign.submit")}
            </Button>
          </>
        ) : null
      }
    >
      {clientId ? (
        <AssignForm {...props} clientId={clientId} />
      ) : hasClientList ? (
        <AssignFormWithClientPicker {...props} />
      ) : (
        <p className="text-sm text-destructive">
          {t("clientSubscriptions.assign.noClientContext")}
        </p>
      )}
    </Modal>
  );
}

/**
 * Mounted only once the parent has confirmed `listClients` exists on the store,
 * so `useOp` — which throws on an unknown op — is safe here. Keeping the lookup
 * in a child is what lets the parent branch without a conditional hook.
 */
function AssignFormWithClientPicker(props: MutationOpComponentProps) {
  const listOp = useOp(props.store, CLIENT_LIST_OP);

  useEffect(() => {
    if (listOp.kind === "query") listOp.setParams({ page: 1, limit: 100 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const page =
    listOp.kind === "query"
      ? (listOp.data as IPaginatedResponse<IClient> | undefined)
      : undefined;

  const clientOptions: ClientOption[] = (page?.data ?? []).map((client) => ({
    label: client.user
      ? `${client.user.firstName} ${client.user.lastName}`.trim() ||
        client.user.email
      : client.id,
    value: client.id,
  }));

  return <AssignForm {...props} clientId="" clientOptions={clientOptions} />;
}

function AssignForm({
  store,
  submit,
  payload,
  close,
  clientId,
  clientOptions,
}: MutationOpComponentProps & {
  clientId: string;
  /** Present only when the client is chosen here rather than supplied. */
  clientOptions?: ClientOption[];
}) {
  const { t } = useI18n();
  // Plans come from client-subscription-plan's `listClientSubscriptionPlanOptions`,
  // picked into the page store — this module never calls the plans API itself.
  const plansOp = useOp(store, PLANS_OP);

  useEffect(() => {
    if (plansOp.kind === "query") plansOp.setParams({ page: 1, limit: 100 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const plans =
    plansOp.kind === "query"
      ? ((
          plansOp.data as IPaginatedResponse<IClientSubscriptionPlan> | undefined
        )?.data ?? [])
      : [];
  const loading = plansOp.kind === "query" && plansOp.isPending;
  const loadError =
    plansOp.kind === "query" && plansOp.isError
      ? t("clientSubscriptions.assign.plansFailed")
      : null;

  if (loading) {
    return (
      <p className="text-sm text-muted-foreground">
        {t("clientSubscriptions.assign.loadingPlans")}
      </p>
    );
  }

  if (loadError) {
    return <p className="text-sm text-destructive">{loadError}</p>;
  }

  return (
    <SchemaForm
      id="assign-sub-form"
      schema={activateClientSubscriptionSchema}
      defaultValues={{
        clientId,
        clientSubscriptionId:
          (payload as AssignPayload | null)?.clientSubscriptionId ?? "",
        timezone: "UTC",
        includeSignupFee: false,
      }}
      fieldConfig={{
        // Hidden when handed a client; a real select when choosing one.
        clientId: clientOptions
          ? {
              type: "select",
              label: t("clientSubscriptions.assign.client"),
              placeholder: t("clientSubscriptions.assign.selectClient"),
              options: clientOptions,
            }
          : { type: "hidden" },
        clientSubscriptionId: {
          label: t("clientSubscriptions.assign.plan"),
          render: ({ field }) => (
            <ClientSubscriptionPlanCards
              plans={plans}
              value={field.value ?? ""}
              onChange={field.onChange}
            />
          ),
        },
        timezone: { label: t("clientSubscriptions.assign.timezone") },
        includeSignupFee: { hidden: true },
      }}
      className="grid gap-4"
      onSubmit={async (values) => {
        await submit(values);
        close();
      }}
    >
      {({ fields, form }) => {
        const selected = plans.find(
          (p) => p.id === form.watch("clientSubscriptionId"),
        );
        const includeSignupFee = form.watch("includeSignupFee");

        return (
          <>
            {fields.clientId}
            {fields.clientSubscriptionId}
            {fields.timezone}
            <label className="flex items-center gap-2 text-sm">
              <Switch
                checked={Boolean(includeSignupFee)}
                disabled={!selected?.signupFee}
                onCheckedChange={(checked) =>
                  form.setValue("includeSignupFee", checked, {
                    shouldValidate: true,
                  })
                }
              />
              {t("clientSubscriptions.assign.includeSignupFee")}
              {selected?.signupFee != null
                ? ` (${Number(selected.signupFee).toFixed(2)} ${selected.billingCurrency})`
                : ` (${t("clientSubscriptions.assign.noFeeOnPlan")})`}
            </label>
          </>
        );
      }}
    </SchemaForm>
  );
}
