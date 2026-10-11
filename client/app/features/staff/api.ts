import type {
  IMessageResponse,
  IPaginatedResponse,
  IStaff,
  IStaffSlip,
  TCreateStaffData,
  TCreateStaffPaymentData,
  TCreateStaffResponse,
  TStaffListQuery,
  TStaffSlipQuery,
  TUpdateStaffData,
  TUpdateStaffPaymentData,
} from "@payback-billing/contracts";
import { API_BASE_URL, BaseService } from "~/lib/api";

class StaffService extends BaseService<IStaff, TCreateStaffData, TUpdateStaffData> {
  constructor() {
    super("/staff");
  }

  list(query: Partial<TStaffListQuery> = {}) {
    const { page = 1, limit = 20, ...rest } = query;
    return this.get<IStaff>({
      page,
      limit,
      ...rest,
    }) as Promise<IPaginatedResponse<IStaff>>;
  }

  getOne(id: string) {
    return this.getSingle<IStaff & Record<string, unknown>>(
      // Roles / direct grants prefill the edit form, as on the list — without
      // them the form opens empty and saving it would clear the grants.
      { _relations: ["user", "user.roles", "user.permissions"] },
      `/${id}`,
    );
  }

  create(body: TCreateStaffData) {
    return this.post(body) as Promise<TCreateStaffResponse>;
  }

  update(id: string, body: TUpdateStaffData) {
    return this.patch(body, undefined, `/${id}`) as Promise<IMessageResponse>;
  }

  remove(id: string) {
    return this.delete<IMessageResponse>(undefined, `/${id}`);
  }

  restore(id: string) {
    return this.patch<IMessageResponse>({}, undefined, `/${id}/restore`);
  }

  /** Record money handed to the staff member. */
  addPayment(id: string, body: TCreateStaffPaymentData) {
    return this.post<IMessageResponse>(
      body as never,
      undefined,
      `/${id}/payments`,
    );
  }

  /** Correct a recorded payment. */
  updatePayment(id: string, paymentId: string, body: TUpdateStaffPaymentData) {
    return this.patch<IMessageResponse, TUpdateStaffPaymentData>(
      body,
      undefined,
      `/${id}/payments/${paymentId}`,
    );
  }

  /** One month of pay — a single object, not a page. */
  slip(id: string, query: TStaffSlipQuery) {
    return this.getSingle<IStaffSlip>(query, `/${id}/slip`);
  }

  /** The printable slip page, opened in a new tab rather than fetched. */
  slipPrintUrl(id: string, month: string, payType?: string) {
    const type = payType ? `&payType=${payType}` : "";
    return `${API_BASE_URL}/staff/${id}/slip/print?month=${month}${type}`;
  }
}

export const staffService = new StaffService();
