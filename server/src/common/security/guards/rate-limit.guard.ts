import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Request, Response } from "express";
import { CacheService } from "../../cache";
import {
  RATE_LIMIT_KEY,
  type RateLimitRule,
} from "../decorators/rate-limit.decorator";

const PREFIX = "rate-limit";

/** Every route, per IP — generous; the auth routes add their own, tighter ones. */
const GLOBAL_RULE: RateLimitRule = { limit: 600, windowSec: 60, by: "ip" };

/**
 * Counts requests in Redis (shared by every server process) and answers 429
 * past a limit. With Redis off it counts in memory, per process — enough to
 * keep dev and a single instance protected.
 */
@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly memory = new Map<string, { count: number; resetAt: number }>();

  constructor(
    private readonly reflector: Reflector,
    private readonly cache: CacheService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== "http") return true;
    const req = context.switchToHttp().getRequest<Request>();
    const res = context.switchToHttp().getResponse<Response>();
    const routeRules =
      this.reflector.getAllAndOverride<RateLimitRule[] | undefined>(
        RATE_LIMIT_KEY,
        [context.getHandler(), context.getClass()],
      ) ?? [];
    const route = `${context.getClass().name}.${context.getHandler().name}`;

    for (const [index, rule] of [GLOBAL_RULE, ...routeRules].entries()) {
      const subject = subjectOf(rule, req);
      if (subject === null) continue;
      const key =
        index === 0 ? `global:${subject}` : `${route}:${index}:${subject}`;
      const { count, ttl } = await this.hit(key, rule.windowSec);
      if (count > rule.limit) {
        res.setHeader("Retry-After", String(ttl));
        throw new HttpException(
          `Too many requests. Try again in ${formatWait(ttl)}.`,
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }
    return true;
  }

  private async hit(
    key: string,
    windowSec: number,
  ): Promise<{ count: number; ttl: number }> {
    const shared = await this.cache.increment(key, windowSec, { prefix: PREFIX });
    if (shared) return shared;

    const now = Date.now();
    const entry = this.memory.get(key);
    if (!entry || entry.resetAt <= now) {
      if (this.memory.size > 10_000) this.sweep(now);
      this.memory.set(key, { count: 1, resetAt: now + windowSec * 1000 });
      return { count: 1, ttl: windowSec };
    }
    entry.count += 1;
    return { count: entry.count, ttl: Math.ceil((entry.resetAt - now) / 1000) };
  }

  private sweep(now: number) {
    for (const [key, entry] of this.memory) {
      if (entry.resetAt <= now) this.memory.delete(key);
    }
  }
}

/** What the rule counts by; null when the request has no such part (skip it). */
function subjectOf(rule: RateLimitRule, req: Request): string | null {
  const ip = req.ip ?? "unknown";
  const body = req.body as { email?: unknown } | undefined;
  const email =
    typeof body?.email === "string" ? body.email.trim().toLowerCase() : null;
  switch (rule.by) {
    case "ip":
      return ip;
    case "email":
      return email;
    case "ip+email":
      return email ? `${ip}|${email}` : ip;
  }
}

function formatWait(seconds: number): string {
  if (seconds < 90) return `${seconds} seconds`;
  return `${Math.ceil(seconds / 60)} minutes`;
}
