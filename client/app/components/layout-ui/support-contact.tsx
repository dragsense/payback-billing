import { LifeBuoy } from "lucide-react";
import { getAppConfig } from "~/config";
import { useI18n } from "~/hooks";
import { cn } from "~/lib/utils";

export type SupportContactProps = {
  className?: string;
};

/** "Technical support: <email>" — from `VITE_SUPPORT_EMAIL`; renders nothing when unset. */
export function SupportContact({ className }: SupportContactProps) {
  const { t } = useI18n();
  const { supportEmail } = getAppConfig();
  if (!supportEmail) return null;

  return (
    <p
      className={cn(
        "flex items-center gap-1.5 text-xs text-muted-foreground",
        className,
      )}
    >
      <LifeBuoy className="size-3.5 shrink-0" aria-hidden="true" />
      <span className="truncate">
        {t("app.technicalSupport")}{" "}
        <a
          className="font-medium text-foreground hover:underline"
          href={`mailto:${supportEmail}`}
        >
          {supportEmail}
        </a>
      </span>
    </p>
  );
}
