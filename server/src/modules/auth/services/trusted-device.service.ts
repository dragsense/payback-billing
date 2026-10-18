import { Injectable, NotFoundException } from "@nestjs/common";
import {
  DEFAULT_TRUSTED_DEVICE_DAYS,
  ESettingType,
  type IMessageResponse,
  type ITrustedDevicesResponse,
} from "@payback-billing/contracts";
import { randomBytes } from "node:crypto";
import type { Repository } from "typeorm";
import { BaseSettingsService, type UserEntity } from "../../../common/base";
import { EntityService } from "../../../common/database";
import { TrustedDeviceEntity } from "../entities/trusted-device.entity";
import { hashToken } from "../utils/auth-crypto";

/** The user's own setting (stored against their user id). */
const REMEMBER_DAYS_KEY = "security.rememberDeviceDays";
const DAY_MS = 24 * 60 * 60_000;

/** What the browser sent with the request — for naming the device. */
export type TDeviceInfo = { userAgent?: string | null; ipAddress?: string | null };

/**
 * "Remember this device": after a second step, a browser can hold a random
 * token (httpOnly cookie) that lets the same user skip that step until it
 * expires. Kept per login row — each host has its own cookie anyway.
 */
@Injectable()
export class TrustedDeviceService {
  constructor(
    private readonly entityService: EntityService,
    private readonly settings: BaseSettingsService,
  ) {}

  async rememberDays(userId: string): Promise<number> {
    const value = await this.settings.getSetting(userId, REMEMBER_DAYS_KEY);
    return typeof value === "number" ? value : DEFAULT_TRUSTED_DEVICE_DAYS;
  }

  async setRememberDays(user: UserEntity, days: number): Promise<void> {
    await this.settings.setSetting(
      user.id,
      REMEMBER_DAYS_KEY,
      days,
      ESettingType.NUMBER,
      undefined,
      undefined,
      user.tenantId ?? null,
    );
    // Off means off — nothing remembered keeps working.
    if (days === 0) await this.repo.delete({ userId: user.id });
  }

  /** Whether `rawToken` is a live trusted device of `userId`; touches it if so. */
  async isTrusted(userId: string, rawToken?: string): Promise<boolean> {
    if (!rawToken) return false;
    const days = await this.rememberDays(userId);
    if (days <= 0) return false;
    const row = await this.repo.findOne({
      where: { userId, deviceId: hashToken(rawToken) },
    });
    if (!row) return false;
    if (expiresAt(row, days).getTime() <= Date.now()) {
      await this.repo.delete({ id: row.id });
      return false;
    }
    await this.repo.update({ id: row.id }, { updatedAt: new Date() });
    return true;
  }

  /** Remember this browser; the raw token for the cookie, or null when off. */
  async trust(
    userId: string,
    info: TDeviceInfo,
  ): Promise<{ token: string; maxAgeMs: number } | null> {
    const days = await this.rememberDays(userId);
    if (days <= 0) return null;
    const token = randomBytes(32).toString("base64url");
    await this.repo.save(
      this.repo.create({
        userId,
        deviceId: hashToken(token),
        deviceName: deviceNameOf(info.userAgent),
        userAgent: info.userAgent ?? null,
        ipAddress: info.ipAddress?.slice(0, 100) ?? null,
      }),
    );
    return { token, maxAgeMs: days * DAY_MS };
  }

  async list(
    userId: string,
    currentToken?: string,
  ): Promise<ITrustedDevicesResponse> {
    const days = await this.rememberDays(userId);
    const current = currentToken ? hashToken(currentToken) : null;
    const rows = await this.repo.find({
      where: { userId },
      order: { updatedAt: "DESC" },
    });
    const now = Date.now();
    return {
      rememberDays: days,
      devices: rows
        .filter((row) => days > 0 && expiresAt(row, days).getTime() > now)
        .map((row) => ({
          id: row.id,
          deviceName: row.deviceName,
          ipAddress: row.ipAddress,
          createdAt: row.createdAt.toISOString(),
          lastUsedAt: row.updatedAt.toISOString(),
          expiresAt: expiresAt(row, days).toISOString(),
          current: row.deviceId === current,
        })),
    };
  }

  async remove(userId: string, id: string): Promise<IMessageResponse> {
    const result = await this.repo.delete({ id, userId });
    if (!result.affected) throw new NotFoundException("Device not found");
    return { message: "Device removed" };
  }

  async removeAll(userId: string): Promise<IMessageResponse> {
    await this.repo.delete({ userId });
    return { message: "All remembered devices removed" };
  }

  private get repo(): Repository<TrustedDeviceEntity> {
    return this.entityService.getRepository(TrustedDeviceEntity);
  }
}

function expiresAt(row: TrustedDeviceEntity, days: number): Date {
  return new Date(row.createdAt.getTime() + days * DAY_MS);
}

/** Order matters: Edge and Opera also say "Chrome", Chrome also says "Safari". */
const BROWSERS: [string, RegExp][] = [
  ["Edge", /Edg\//],
  ["Opera", /OPR\//],
  ["Chrome", /Chrome\//],
  ["Firefox", /Firefox\//],
  ["Safari", /Safari\//],
];
const SYSTEMS: [string, RegExp][] = [
  ["Android", /Android/],
  ["iOS", /iPhone|iPad|iPod/],
  ["Windows", /Windows/],
  ["macOS", /Mac OS X/],
  ["Linux", /Linux/],
];

/** "Chrome on Windows" — enough to recognise a device in the list. */
function deviceNameOf(userAgent?: string | null): string | null {
  if (!userAgent) return null;
  const match = (list: [string, RegExp][]) =>
    list.find(([, pattern]) => pattern.test(userAgent))?.[0];
  const browser = match(BROWSERS) ?? "Browser";
  const os = match(SYSTEMS);
  return os ? `${browser} on ${os}` : browser;
}
