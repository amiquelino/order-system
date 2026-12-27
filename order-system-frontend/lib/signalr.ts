import { useSyncExternalStore } from "react";
import {
  HubConnection,
  HubConnectionBuilder,
  HubConnectionState,
  LogLevel,
} from "@microsoft/signalr";
import { NOTIFICATIONS_BASE_URL } from "./config";

// One hub connection per tab, plus a tiny store of its state so the UI can show
// "Ao vivo" / "Reconectando…" / "Offline" (spec 008, research Decision 7). The
// lifecycle callbacks are registered once, when the connection is built, so
// remounting a page never stacks duplicate handlers.

export type ConnectionState = "connecting" | "connected" | "reconnecting" | "disconnected";

let connection: HubConnection | null = null;
let state: ConnectionState = "connecting";
let startPromise: Promise<void> | null = null;
const stateListeners = new Set<() => void>();
const reconnectedListeners = new Set<() => void>();

function setState(next: ConnectionState) {
  if (state === next) return;
  state = next;
  stateListeners.forEach((listener) => listener());
}

export function getOrderHubConnection(): HubConnection {
  if (!connection) {
    connection = new HubConnectionBuilder()
      .withUrl(`${NOTIFICATIONS_BASE_URL}/orderhub`)
      .withAutomaticReconnect()
      // Information, not lower: the E2E test asserts on the "WebSocket connected" log.
      .configureLogging(LogLevel.Information)
      .build();

    connection.onreconnecting(() => setState("reconnecting"));
    connection.onreconnected(() => {
      setState("connected");
      reconnectedListeners.forEach((listener) => listener());
    });
    // Fires when a stop() completes or automatic reconnection gives up.
    connection.onclose(() => setState("disconnected"));
  }

  return connection;
}

/** Starts the connection if it isn't running; concurrent callers share one start. */
export function ensureHubStarted(): Promise<void> {
  const hub = getOrderHubConnection();
  if (hub.state === HubConnectionState.Connected) {
    setState("connected");
    return Promise.resolve();
  }
  if (hub.state !== HubConnectionState.Disconnected) {
    return startPromise ?? Promise.resolve();
  }

  setState("connecting");
  startPromise = hub
    .start()
    .then(() => setState("connected"))
    .catch(() => setState("disconnected"))
    .finally(() => {
      startPromise = null;
    });
  return startPromise;
}

export function getConnectionState(): ConnectionState {
  return state;
}

export function subscribeConnectionState(listener: () => void): () => void {
  stateListeners.add(listener);
  return () => stateListeners.delete(listener);
}

export function useHubConnectionState(): ConnectionState {
  return useSyncExternalStore(subscribeConnectionState, getConnectionState, () => "connecting");
}

/** Runs the callback each time the connection comes back after dropping. */
export function onHubReconnected(callback: () => void): () => void {
  reconnectedListeners.add(callback);
  return () => reconnectedListeners.delete(callback);
}
