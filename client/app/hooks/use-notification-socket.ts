import { useEffect } from "react";
import type { INotification } from "@payback-billing/contracts";
import { ensureSocketConnected, getSocket } from "~/lib/socket";

export type UseNotificationSocketCallbacks = {
  onNotification?: (notification: INotification) => void;
  onNotificationRead?: (notificationId: string) => void;
};

/**
 * Thin realtime helper (same idea as `useChatSocket`).
 * Data/mutations live in `features/notifications/ops`.
 */
export function useNotificationSocket({
  onNotification,
  onNotificationRead,
}: UseNotificationSocketCallbacks) {
  useEffect(() => {
    let mounted = true;

    const handleNotification = (notification: INotification) => {
      onNotification?.(notification);
    };
    const handleRead = (notificationId: string) => {
      onNotificationRead?.(notificationId);
    };

    void ensureSocketConnected().then(() => {
      if (!mounted) return;
      const socket = getSocket();
      socket.on("notification", handleNotification);
      socket.on("notificationRead", handleRead);
    });

    return () => {
      mounted = false;
      // Only this caller's handlers — the bell and a page may both listen.
      const socket = getSocket();
      socket.off("notification", handleNotification);
      socket.off("notificationRead", handleRead);
    };
  }, [onNotification, onNotificationRead]);
}
