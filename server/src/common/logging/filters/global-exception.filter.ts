import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { RequestContext } from "../../context";
import { AppLoggerService } from "../services/app-logger.service";

type HttpErrorBody = {
  message?: string | string[];
  error?: string;
  // Anything else a guard puts on the body — `code`, `reason`, `features` —
  // is what the SPA branches on, so it is passed through.
  [key: string]: unknown;
};

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  constructor(private readonly logger: AppLoggerService) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    if (response.headersSent) return;

    const statusCode =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;
    const error = exception instanceof Error ? exception : undefined;
    const body = this.httpBody(exception);
    const isDevelopment = process.env.NODE_ENV !== "production";

    this.logger.exception(
      {
        method: request.method,
        path: request.path,
        statusCode,
        exceptionType: error?.name ?? "UnknownException",
      },
      error,
    );

    const isBrowserNavigation =
      request.method === "GET" &&
      Boolean(request.headers.accept?.includes("text/html")) &&
      !(request as Request & { xhr?: boolean }).xhr;

    if (isBrowserNavigation) {
      const display =
        statusCode >= 500 && !isDevelopment
          ? "Internal Server Error"
          : body.message;
      response.status(statusCode).type("html").send(`<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Error ${statusCode}</title>
    <style>
      body { font-family: system-ui, sans-serif; text-align: center; padding: 50px; background: #f8f9fa; }
      h1 { font-size: 3em; margin-bottom: 0.5em; color: #dc3545; }
      p { color: #555; margin-bottom: 1em; }
      pre { background: #eee; padding: 1em; border-radius: 5px; text-align: left; overflow-x: auto; }
    </style>
  </head>
  <body>
    <h1>Error ${statusCode}</h1>
    <p>While requesting <code>${escapeHtml(request.url)}</code></p>
    ${
      isDevelopment
        ? `<pre>${escapeHtml(JSON.stringify(display, null, 2))}</pre>`
        : `<p>${escapeHtml(typeof display === "string" ? display : "An error occurred")}</p>`
    }
    ${
      isDevelopment && error?.stack
        ? `<pre>${escapeHtml(error.stack)}</pre>`
        : ""
    }
    <p><a href="/server/api/docs">API Docs</a></p>
  </body>
</html>`);
      return;
    }

    response.status(statusCode).json({
      statusCode,
      message:
        statusCode >= 500 && !isDevelopment
          ? "Internal Server Error"
          : body.message,
      ...(body.error ? { error: body.error } : {}),
      ...body.extra,
      path: request.path,
      timestamp: new Date().toISOString(),
      requestId: RequestContext.get("requestId"),
      ...(isDevelopment && error
        ? { exceptionType: error.name, stack: error.stack }
        : {}),
    });
  }

  private httpBody(
    exception: unknown,
  ): {
    message: string | string[];
    error?: string;
    extra?: Record<string, unknown>;
  } {
    if (!(exception instanceof HttpException)) {
      return {
        message:
          exception instanceof Error
            ? exception.message
            : "Internal Server Error",
      };
    }

    const response = exception.getResponse();
    if (typeof response === "string") return { message: response };
    const { message, error, statusCode: _statusCode, ...extra } =
      response as HttpErrorBody;
    return {
      message: message ?? exception.message,
      ...(error ? { error } : {}),
      extra,
    };
  }
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
