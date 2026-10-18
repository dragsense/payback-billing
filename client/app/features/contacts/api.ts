import type {
  IContact,
  IMessageResponse,
  IPaginatedResponse,
  TContactListQuery,
  TUpdateContactData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

/** Website leads — platform owner only. Leads arrive from the public form. */
class ContactsService extends BaseService<IContact, never, TUpdateContactData> {
  constructor() {
    super("/contact");
  }

  list(query: Partial<TContactListQuery> = {}) {
    const { page = 1, limit = 20, ...rest } = query;
    return this.get<IContact>({ page, limit, ...rest }) as Promise<
      IPaginatedResponse<IContact>
    >;
  }

  update(id: string, body: TUpdateContactData) {
    return this.patch<IMessageResponse>(body, undefined, `/${id}`);
  }

  remove(id: string) {
    return this.delete<IMessageResponse>(undefined, `/${id}`);
  }

  restore(id: string) {
    return this.patch<IMessageResponse>({} as never, undefined, `/${id}/restore`);
  }
}

export const contactsService = new ContactsService();
