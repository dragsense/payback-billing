import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from "@nestjs/common";
import { Observable, tap } from "rxjs";
import type { Request, Response } from "express";
import {
  DomainEventRegistry,
  httpOperationFromMethod,
} from "../domain-event.registry";
import { EventService } from "../event.service";

/**
 * HTTP-only domain events for registered endpoints.
 * Emits `{module}.http.{create|update|delete}` after a successful mutation.
 *
 * Custom domain events (e.g. credentials.created) — call EventService.emitEntity
 * from the service. Do not parse response bodies here.
 */
@Injectable()
export class DomainEventInterceptor implements NestInterceptor {
  constructor(private readonly events: EventService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<Request>();
    const response = context.switchToHttp().getResponse<Response>();
    const url = request.originalUrl || request.url;
    const method = request.method;

    if (url.includes("/events")) {
      return next.handle();
    }

    if (!this.events.isGloballyEnabled()) {
      return next.handle();
    }

    const rule = DomainEventRegistry.ruleForEndpoint(url, method);
    if (!rule) {
      return next.handle();
    }

    return next.handle().pipe(
      tap(() => {
        if (response.statusCode >= 400) return;

        this.events.emitHttp({
          module: rule.module,
          operation: httpOperationFromMethod(method),
          endpoint: url,
          method,
          statusCode: response.statusCode,
        });
      }),
    );
  }
}
