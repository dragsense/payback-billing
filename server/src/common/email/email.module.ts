import { Global, Module } from "@nestjs/common";
import { BaseBusinessModule } from "../base/business/base-business.module";
import { BusinessEmailBrandingService } from "./business-email-branding.service";
import { EmailService } from "./email.service";
import { EmailTemplateService } from "./email-template.service";

@Global()
@Module({
  imports: [BaseBusinessModule],
  providers: [EmailService, EmailTemplateService, BusinessEmailBrandingService],
  exports: [EmailService, EmailTemplateService, BusinessEmailBrandingService],
})
export class EmailModule {}
