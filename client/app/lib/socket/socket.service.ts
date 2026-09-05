import { io, type Socket } from "socket.io-client";
import { API_BASE_URL } from "~/lib/api";
import { getApiAccessToken } from "~/lib/api/token";
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from "./socket.events";

/**
 * Gateway Engine.IO path (`/server/api` → `/server/socket.io`).
 * Nest listens on `/socket.io`; nginx strips the `/server` prefix.
 */
export const SOCKET_PATH = API_BASE_URL.replace(/\/api\/?$/, "/socket.io");

/** Absolute API origin, or undefined for same-origin (path carries `/server`). */
export const SOCKET_BASE_URL = (() => {
  const withoutApi = API_BASE_URL.replace(/\/api\/?$/, "");
  if (/^https?:\/\//i.test(withoutApi)) {
    return new URL(withoutApi).origin;
  }
  return undefined;
})();

let socket: Socket<ServerToClientEvents, ClientToServerEvents> | null = null;

export function getSocket() {
  if (!socket) {
    socket = io(SOCKET_BASE_URL, {
      path: SOCKET_PATH,
      transports: ["polling", "websocket"],
      autoConnect: false,
      reconnection: true,
      reconnectionAttempts: 5,
      withCredentials: true,
      auth: () => ({
        token: getApiAccessToken(),
      }),
    });
  }
  return socket;
}

export function ensureSocketConnected(): Promise<Socket> {
  const s = getSocket();
  if (s.connected) return Promise.resolve(s);

  return new Promise((resolve, reject) => {
    const onConnect = () => {
      cleanup();
      resolve(s);
    };
    const onError = (err: Error) => {
      cleanup();
      reject(err);
    };
    const cleanup = () => {
      s.off("connect", onConnect);
      s.off("connect_error", onError);
    };

    s.on("connect", onConnect);
    s.on("connect_error", onError);
    s.connect();
  });
}

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
}

export function socketEmit<TResponse = unknown>(
  event: keyof ClientToServerEvents,
  data?: unknown,
): Promise<TResponse> {
  return ensureSocketConnected().then(
    (s) =>
      new Promise((resolve, reject) => {
        const emit = s.emit.bind(s) as (
          name: keyof ClientToServerEvents,
          payload: unknown,
          ack: (response: unknown) => void,
        ) => void;
        emit(event, data, (response) => {
          resolve(response as TResponse);
        });
        setTimeout(() => reject(new Error("Socket ack timeout")), 10_000);
      }),
  );
}
