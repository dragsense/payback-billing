import { useParams } from "react-router";
import { OpsProvider } from "~/ops";
import { businessDetailOps } from "~/features/business";

export function meta() {
  return [{ title: "Business" }];
}

export default function BusinessDetailPage() {
  const { id = "" } = useParams<{ id: string }>();

  return (
    <OpsProvider
      store={businessDetailOps}
      initialParams={{
        getBusiness: { id },
        listBusinessSubscriptionsForBusiness: {
          businessId: id,
          page: 1,
          limit: 50,
        },
        listBusinessIntegrationsForBusiness: {
          businessId: id,
          page: 1,
          limit: 50,
        },
      }}
    >
      {({ components }) => components.getBusiness}
    </OpsProvider>
  );
}
