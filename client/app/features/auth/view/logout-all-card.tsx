import { LogOut } from "lucide-react";
import { useNavigate } from "react-router";
import { CardPanel } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { PUBLIC_ROUTES } from "~/config";
import { useI18n } from "~/hooks";
import { useOp, type OpsStore } from "~/ops";

/** "Sign out of all devices" — revokes every session, then returns to login. */
export function LogoutAllCard({ store }: { store: OpsStore }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const logoutAll = useOp(store, "logoutAll");
  if (logoutAll.kind !== "mutation") return null;

  return (
    <CardPanel
      title={t("auth.logoutAll.title")}
      description={t("auth.logoutAll.description")}
    >
      <Button
        type="button"
        variant="destructive"
        disabled={logoutAll.isPending}
        onClick={() =>
          void logoutAll
            .run({})
            .then(() => navigate(PUBLIC_ROUTES.LOGIN, { replace: true }))
            .catch(() => {})
        }
      >
        <LogOut className="size-4" />
        {t("auth.logoutAll.action")}
      </Button>
    </CardPanel>
  );
}
