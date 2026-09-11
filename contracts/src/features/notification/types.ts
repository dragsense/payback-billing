import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface.js";
import type { IFcmDevice } from "./interface.js";
import type {
  createNotificationSchema,
  createPushSubscriptionSchema,
  notificationListQuerySchema,
  notificationPreferencesSchema,
  registerFcmDeviceSchema,
} from "./schema.js";

export type TCreateNotificationData = z.infer<typeof createNotificationSchema>;
export type TCreatePushSubscriptionData = z.infer<
  typeof createPushSubscriptionSchema
>;
export type TRegisterFcmDeviceData = z.infer<typeof registerFcmDeviceSchema>;
export type TNotificationListQuery = z.infer<typeof notificationListQuerySchema>;
export type TNotificationPreferences = z.infer<
  typeof notificationPreferencesSchema
>;

export type TRegisterFcmDeviceResponse = IMessageResponse & {
  device: IFcmDevice;
};

export type TUnregisterFcmDeviceResponse = IMessageResponse & {
  removed: boolean;
};

export type TFcmDevicesListResponse = {
  devices: IFcmDevice[];
  count: number;
};

export type TUnreadCountResponse = { count: number };

export type TMarkAllReadResponse = IMessageResponse & { count: number };
