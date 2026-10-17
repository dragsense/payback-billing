import { createOps, pickOps } from "~/ops";
import { contactsOpsCore } from "./core";

export const contactsListOps = createOps({
  id: "contacts-list",
  scope: "page",
  ops: pickOps(contactsOpsCore, [
    "listContacts",
    "updateContactStatus",
    "deleteContact",
    "restoreContact",
  ]),
});
