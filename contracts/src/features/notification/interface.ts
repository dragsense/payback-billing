import type { z } from "zod";
import type {
  fcmDeviceSchema,
  notificationSchema,
  paginatedNotificationsSchema,
  pushSubscriptionKeysSchema,
} from "./schema.js";

export interface INotification extends z.infer<typeof notificationSchema> {}

export interface IPaginatedNotifications
  extends z.infer<typeof paginatedNotificationsSchema> {}

export interface IPushSubscriptionKeys
  extends z.infer<typeof pushSubscriptionKeysSchema> {}

export interface IPushSubscription {
  id: string;
  userId: string;
  endpoint: string;
  keys: IPushSubscriptionKeys;
  userAgent?: string | null;
  deviceId?: string | null;
  createdAt: string | Date;
}

export interface IFcmDevice extends z.infer<typeof fcmDeviceSchema> {}

