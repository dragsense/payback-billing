import { Link } from "react-router";
import { Button } from "~/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "~/components/ui/card";
import { APP_ROUTES } from "~/config";

export function meta() {
  return [{ title: "Unauthorized" }];
}

export default function UnauthorizedPage() {
  return (
    <Card className="max-w-lg border-border/60 bg-card/90 shadow-sm">
      <CardHeader>
        <CardTitle className="font-heading text-xl">Unauthorized</CardTitle>
        <CardDescription>
          You do not have access to that page.
        </CardDescription>
      </CardHeader>
      <CardFooter>
        <Button asChild variant="outline">
          <Link to={APP_ROUTES.HOME}>Back home</Link>
        </Button>
      </CardFooter>
    </Card>
  );
}
