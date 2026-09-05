import type { INotification } from "@payback-billing/contracts";

/** Server → client events. */
export type ServerToClientEvents = {
  notification: (notification: INotification) => void;
  notificationRead: (notificationId: string) => void;
};

/** Client → server events. */
export type ClientToServerEvents = {
  joinUserRoom: (
    data: { userId: string },
    callback?: (response: { success: boolean }) => void,
  ) => void;
};
