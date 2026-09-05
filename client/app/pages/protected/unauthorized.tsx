import { Link } from "react-router";
import { Button } from "~/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "~/components/ui/card";
import { APP_ROUTES } from "~/config";
import { useI18n } from "~/hooks";
import { opT } from "~/locales";

export function meta() {
  return [{ title: opT("unauthorized.title") }];
}

export default function UnauthorizedPage() {
  const { t } = useI18n();

  return (
    <Card className="max-w-lg border-border/60 bg-card/90 shadow-sm">
      <CardHeader>
        <CardTitle className="font-heading text-xl">
          {t("unauthorized.title")}
        </CardTitle>
        <CardDescription>{t("unauthorized.description")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-1 text-sm text-muted-foreground">
        <p>{t("unauthorized.message")}</p>
        <p className="text-xs">{t("unauthorized.hint")}</p>
      </CardContent>
      <CardFooter>
        <Button asChild variant="outline">
          <Link to={APP_ROUTES.DASHBOARD}>
            {t("unauthorized.backToDashboard")}
          </Link>
        </Button>
      </CardFooter>
    </Card>
  );
}
