import { Module } from "@nestjs/common";
import { APP_INTERCEPTOR } from "@nestjs/core";
import { BrowserHtmlInterceptor } from "./interceptors/browser-html.interceptor";

/**
 * Browser GET + Accept: text/html → HTML success bodies.
 * Errors stay in LoggingModule GlobalExceptionFilter (HTML or JSON).
 */
@Module({
  providers: [
    { provide: APP_INTERCEPTOR, useClass: BrowserHtmlInterceptor },
  ],
})
export class BrowserHtmlModule {}
