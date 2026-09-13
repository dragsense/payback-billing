import { Controller, Get, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { ExchangeRatesService, type TExchangeRate } from "./exchange-rates.service";

@ApiTags("Exchange rates")
@ApiBearerAuth("access-token")
@Controller("exchange-rates")
export class ExchangeRatesController {
  constructor(private readonly exchangeRates: ExchangeRatesService) {}

  /** `GET /exchange-rates/convert?from=USD&to=PKR&amount=100` */
  @Get("convert")
  convert(
    @Query("from") from: string,
    @Query("to") to: string,
    @Query("amount") amount?: string,
  ): Promise<TExchangeRate> {
    const value = amount === undefined ? 1 : Number(amount);
    return this.exchangeRates.convert(from, to, Number.isFinite(value) ? value : 1);
  }
}
