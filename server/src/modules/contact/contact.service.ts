import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  EContactStatus,
  ENotificationType,
  filtersFromListSchema,
  contactListQuerySchema,
  type IContact,
  type IListStats,
  type IMessageResponse,
  type IPaginatedResponse,
  type TContactListQuery,
  type TCreateContactData,
  type TUpdateContactData,
} from "@payback-billing/contracts";
import { BaseBusinessService, NotificationDispatcher } from "../../common/base";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import { EmailService, EmailTemplateService } from "../../common/email";
import { countWhere, type EntityQueryConfig } from "../../common/query";
import type { AppConfig, PlatformOwnerConfig } from "../../config";
import { ContactEntity } from "./entities";

const CONTACT_QUERY: EntityQueryConfig = {
  alias: "contact",
  searchable: ["firstName", "lastName", "email", "phone", "businessName"],
  sortable: ["createdAt", "status"],
  defaultSort: { field: "createdAt", order: "DESC" },
  filters: filtersFromListSchema(contactListQuerySchema),
};

const esc = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/**
 * Website leads. The public form stores each one in the platform's tenant,
 * notifies the platform owners and emails `CONTACT_EMAIL` (else the platform
 * owner). Reads are platform-owner only (controller), tenant-scoped to the
 * platform like anything else it keeps.
 */
@Injectable()
export class ContactService {
  private readonly logger = new Logger(ContactService.name);
  private readonly contacts: IBoundEntityService<ContactEntity>;

  constructor(
    entityService: EntityService,
    private readonly businesses: BaseBusinessService,
    private readonly notifications: NotificationDispatcher,
    private readonly email: EmailService,
    private readonly templates: EmailTemplateService,
    private readonly config: ConfigService,
  ) {
    this.contacts = entityService.bind(ContactEntity, CONTACT_QUERY);
  }

  async submit(input: TCreateContactData): Promise<IMessageResponse> {
    const row = await this.contacts.create({
      ...input,
      status: EContactStatus.NEW,
      // Public request: no tenant in context, so place it in the platform's.
      tenantId: await this.businesses.platformTenantId(),
    });
    const name = `${row.firstName} ${row.lastName}`.trim();
    this.logger.log(`Contact submission ${row.id} from ${row.email}`);

    await this.notifications.notify({
      recipients: await this.notifications.platformOwners(),
      title: "New website lead",
      message: `${name}${row.businessName ? ` (${row.businessName})` : ""} asked about ${row.plan || "access"}.`,
      type: ENotificationType.INFO,
      entityType: "contact",
      metadata: { contactId: row.id },
    });

    // The lead is stored and the owners notified, so a mail failure is
    // logged rather than shown to the visitor.
    if (!(await this.sendEmail(row, name))) {
      this.logger.warn(`Contact ${row.id}: email not delivered`);
    }
    return { message: "Thanks — we'll be in touch shortly." };
  }

  list(query: TContactListQuery): Promise<IPaginatedResponse<IContact>> {
    return this.contacts.list(query);
  }

  stats(query: TContactListQuery): Promise<IListStats> {
    const status = (value: EContactStatus) =>
      countWhere(`"contact"."status" = '${value}'`);
    return this.contacts.stats(query, {
      new: status(EContactStatus.NEW),
      contacted: status(EContactStatus.CONTACTED),
    });
  }

  async update(id: string, input: TUpdateContactData): Promise<IMessageResponse> {
    await this.contacts.require(id);
    await this.contacts.update(id, { status: input.status });
    return { message: "Lead updated successfully" };
  }

  async remove(id: string): Promise<IMessageResponse> {
    await this.contacts.require(id);
    await this.contacts.softDelete(id);
    return { message: "Lead deleted successfully" };
  }

  async restore(id: string): Promise<IMessageResponse> {
    await this.contacts.restore(id);
    return { message: "Lead restored successfully" };
  }

  private sendEmail(row: ContactEntity, name: string): Promise<boolean> {
    const to =
      process.env.CONTACT_EMAIL ||
      this.config.getOrThrow<PlatformOwnerConfig>("platformOwner").email;
    const app = this.config.getOrThrow<AppConfig>("app");
    const rows: [string, string][] = [
      ["Name", name],
      ["Email", row.email],
      ["Phone", row.phone || "-"],
      ["Business", row.businessName || "-"],
      ["Plan", row.plan || "-"],
    ];
    return this.email.send({
      to,
      subject: `New contact: ${row.businessName || name} (${row.plan || "no plan"}) · ${app.name}`,
      html: this.templates.generateHTML({
        title: "New contact submission",
        greeting: "New lead received",
        content: `${rows
          .map(([label, value]) => `<p><b>${label}:</b> ${esc(value)}</p>`)
          .join("")}<p><b>Message:</b><br/>${esc(row.message || "-").replace(/\n/g, "<br/>")}</p>`,
      }),
      text: this.templates.generateText({
        title: "New contact submission",
        greeting: "New lead received",
        content: `${rows.map(([l, v]) => `${l}: ${v}`).join("\n")}\n\n${row.message || "-"}`,
      }),
    });
  }
}
