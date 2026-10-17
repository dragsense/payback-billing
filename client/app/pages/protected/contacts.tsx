import { contactsListOps } from "~/features/contacts";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { OpsProvider } from "~/ops";

export function meta() {
  return [{ title: "Website leads" }];
}

export default function ContactsPage() {
  const { t } = useI18n();

  return (
    <Page title={t("contacts.title")} description={t("contacts.description")}>
      <OpsProvider
        store={contactsListOps}
        initialParams={{ listContacts: { page: 1 } }}
      >
        {({ components }) => components.listContacts}
      </OpsProvider>
    </Page>
  );
}
