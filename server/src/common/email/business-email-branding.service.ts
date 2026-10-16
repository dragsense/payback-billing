import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { BusinessEntity } from '../base/business/entities/business.entity';
import { BaseBusinessService } from '../base/business/base-business.service';
import type { AppConfig, TenantConfig } from '../../config';
import type { EmailTemplateOptions } from './types';

type BusinessEmailBrand = Pick<EmailTemplateOptions, 'appName' | 'appUrl'>;

@Injectable()
export class BusinessEmailBrandingService {
  private readonly app: AppConfig;
  private readonly tenant: TenantConfig;

  constructor(
    private readonly businesses: BaseBusinessService,
    config: ConfigService,
  ) {
    this.app = config.getOrThrow<AppConfig>('app');
    this.tenant = config.getOrThrow<TenantConfig>('tenant');
  }

  async forTenant(
    tenantId: string | null | undefined,
  ): Promise<BusinessEmailBrand> {
    if (!tenantId) {
      return {
        appName: this.app.name,
        appUrl: this.app.appUrl,
      };
    }
    const business = await this.businesses.findByTenantId(tenantId);
    if (!business) {
      throw new Error(`No business found for email tenant ${tenantId}`);
    }
    if (await this.businesses.isPlatform(business)) {
      return { appName: this.app.name, appUrl: this.app.appUrl };
    }
    return this.forBusiness(business);
  }

  forBusiness(
    business: Pick<BusinessEntity, 'name' | 'domain'>,
  ): BusinessEmailBrand {
    return {
      appName: business.name,
      appUrl: resolveBusinessAppUrl(
        this.app.appUrl,
        business.domain,
        this.tenant.platformDomain,
      ),
    };
  }
}

export function resolveBusinessAppUrl(
  appUrl: string,
  businessDomain: string | null,
  platformDomain: string,
): string {
  const url = new URL(appUrl);
  if (businessDomain) {
    const domain = businessDomain.trim().toLowerCase();
    url.hostname = domain.includes('.')
      ? domain
      : `${domain}.${platformDomain}`;
  }
  return url.toString().replace(/\/$/, '');
}
