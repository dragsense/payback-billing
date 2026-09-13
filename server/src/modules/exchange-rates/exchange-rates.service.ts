import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ESubscriptionBillingCurrency } from "@payback-billing/contracts";

/** ExchangeRate-API open endpoint — no key, daily updates, covers PKR/AED/GCC. */
const RATES_URL = "https://open.er-api.com/v6/latest";
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

type RatesTable = {
  base: string;
  rates: Record<string, number>;
  updatedAt: string;
  fetchedAt: number;
};

export type TExchangeRate = {
  from: string;
  to: string;
  rate: number;
  amount: number;
  converted: number;
  updatedAt: string;
};

/**
 * Live exchange rates with an in-memory cache per base currency. When the
 * provider is unreachable the last fetched table is served, however old, so
 * a provider outage never blocks billing.
 */
@Injectable()
export class ExchangeRatesService {
  private readonly logger = new Logger(ExchangeRatesService.name);
  private readonly cache = new Map<string, RatesTable>();

  async convert(from: string, to: string, amount = 1): Promise<TExchangeRate> {
    const source = this.assertCurrency(from);
    const target = this.assertCurrency(to);
    const table = await this.table(source);
    const rate = source === target ? 1 : table.rates[target];
    if (!rate) {
      throw new ServiceUnavailableException(`No rate for ${source} → ${target}`);
    }
    return {
      from: source,
      to: target,
      rate,
      amount,
      converted: Math.round(amount * rate * 100) / 100,
      updatedAt: table.updatedAt,
    };
  }

  private assertCurrency(code: string): string {
    const upper = String(code ?? "").toUpperCase();
    if (!Object.values<string>(ESubscriptionBillingCurrency).includes(upper)) {
      throw new BadRequestException(`Unsupported currency "${code}"`);
    }
    return upper;
  }

  private async table(base: string): Promise<RatesTable> {
    const cached = this.cache.get(base);
    if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) return cached;

    try {
      const response = await fetch(`${RATES_URL}/${base}`, {
        signal: AbortSignal.timeout(8000),
      });
      const body = (await response.json()) as {
        result?: string;
        rates?: Record<string, number>;
        time_last_update_utc?: string;
      };
      if (!response.ok || body.result !== "success" || !body.rates) {
        throw new Error(`provider responded ${response.status}`);
      }
      const table: RatesTable = {
        base,
        rates: body.rates,
        updatedAt: body.time_last_update_utc ?? new Date().toUTCString(),
        fetchedAt: Date.now(),
      };
      this.cache.set(base, table);
      return table;
    } catch (error) {
      this.logger.warn(
        `Exchange rate fetch for ${base} failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      if (cached) return cached;
      throw new ServiceUnavailableException("Exchange rates are unavailable right now");
    }
  }
}
