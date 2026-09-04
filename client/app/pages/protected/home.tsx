import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui/card";
import { useSession } from "~/features/auth";

export function meta() {
  return [{ title: "Home" }];
}

export default function HomePage() {
  const session = useSession();
  const user = session?.user;

  if (!user) {
    return <p className="text-sm text-muted-foreground">Loading session…</p>;
  }

  return (
    <Card className="max-w-lg border-border/60 bg-card/90 shadow-sm">
      <CardHeader>
        <CardTitle className="font-heading text-xl">Home</CardTitle>
        <CardDescription>
          Signed in as {user.firstName} {user.lastName} ({user.email})
        </CardDescription>
      </CardHeader>
    </Card>
  );
}
