import { brandingPageOps } from "~/features/customization";
import { useSession } from "~/features/auth";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider } from "~/ops";

export function meta() {
  return [{ title: "Branding" }];
}

/** Business owner / admin — the business portal's theme and branding. */
export default function BrandingPage() {
  const { t } = useI18n();
  const session = useSession();
  const businessId = session?.user.businessId ?? "";

  return (
    <Page title={t("branding.title")} description={t("branding.description")}>
      {businessId ? (
        <OpsProvider
          store={brandingPageOps}
          initialParams={{ getBranding: { businessId } }}
        >
          {({ components }) => components.getBranding}
        </OpsProvider>
      ) : (
        <p className="text-sm text-muted-foreground">{t("branding.noBusiness")}</p>
      )}
    </Page>
  );
}
