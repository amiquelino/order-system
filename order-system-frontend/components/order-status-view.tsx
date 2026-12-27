"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";

import { CancelOrderDialog } from "@/components/cancel-order-dialog";
import { ConnectionIndicator } from "@/components/connection-indicator";
import { OrderNotFound } from "@/components/order-not-found";
import { OrderTimeline } from "@/components/order-timeline";
import { StatusBadge } from "@/components/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { canCancel } from "@/lib/order-status";
import { getOrderStatus, type GetOrderStatusResult } from "@/lib/orders-api";
import { ensureHubStarted, getOrderHubConnection, onHubReconnected } from "@/lib/signalr";

type View =
  | { kind: "loading" }
  | { kind: "ready"; status: string }
  | { kind: "notFound" }
  | { kind: "error" };

function sameOrder(a: string, b: string) {
  return a.toLowerCase() === b.toLowerCase();
}

// Live status of one order (spec 008, US2). Every update goes through a version
// counter: an event bumps it, and a fetch only applies its result if no event
// arrived while it was in flight (research Decision 8), so a slow response can
// never overwrite a newer pushed status.
export function OrderStatusView({ orderId }: { orderId: string }) {
  const [view, setView] = useState<View>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const versionRef = useRef(0);
  // The first request of each attempt, shared across React StrictMode's dev-only
  // mount → cleanup → mount. Without this the remount discards a valid response
  // and waits on a second request; on a slow API the screen stays on the skeleton.
  const initialRequestRef = useRef<{ attempt: number; promise: Promise<GetOrderStatusResult> } | null>(null);
  const statusRef = useRef<HTMLDivElement>(null);
  const [focusStatus, setFocusStatus] = useState(false);

  // After a successful cancel the dialog unmounts with the button, and Radix's
  // FocusScope then sends focus to the (gone) trigger, i.e. <body>, on a
  // setTimeout(0). Queue ours after it so keyboard users stay on the status (FR-022).
  useEffect(() => {
    if (!focusStatus) return;
    const timer = setTimeout(() => statusRef.current?.focus(), 0);
    return () => clearTimeout(timer);
  }, [focusStatus]);

  useEffect(() => {
    let active = true;
    const hub = getOrderHubConnection();

    function initialRequest() {
      if (initialRequestRef.current?.attempt !== attempt) {
        initialRequestRef.current = { attempt, promise: getOrderStatus(orderId) };
      }
      return initialRequestRef.current.promise;
    }

    async function load(request: () => Promise<GetOrderStatusResult> = () => getOrderStatus(orderId)) {
      const startedAt = versionRef.current;
      const result = await request();
      if (!active || versionRef.current !== startedAt) return false;
      if (result.kind === "ok") setView({ kind: "ready", status: result.status });
      else setView({ kind: result.kind });
      return result.kind === "ok";
    }

    function handleStatusChanged(changedOrderId: string, status: string) {
      if (!active || !sameOrder(changedOrderId, orderId)) return; // FR-013
      versionRef.current += 1;
      setView({ kind: "ready", status });
    }

    hub.on("OrderStatusChanged", handleStatusChanged);
    // After a reconnect, events sent while offline are gone: fetch again (FR-011).
    const stopReconnected = onHubReconnected(() => void load());

    void (async () => {
      const found = await load(initialRequest);
      // Only connect for an order that exists (data-model "Estados da tela"), then
      // fetch once more to cover any change between the first fetch and the start.
      if (!found || !active) return;
      await ensureHubStarted();
      if (active) await load();
    })();

    return () => {
      active = false;
      hub.off("OrderStatusChanged", handleStatusChanged);
      stopReconnected();
    };
  }, [orderId, attempt]);

  function retry() {
    setView({ kind: "loading" });
    setAttempt((n) => n + 1);
  }

  // Cancel outcomes (US3). A success shows Cancelled at once; the pushed event,
  // when it arrives, confirms the same value. A 409 means the status changed
  // under us (e.g. another tab), so fetch the current one.
  function handleCancelled() {
    versionRef.current += 1;
    setNotice(null);
    setView({ kind: "ready", status: "Cancelled" });
    setFocusStatus(true);
  }
  function handleConflict() {
    setNotice("Este pedido não pode mais ser cancelado.");
    setAttempt((n) => n + 1);
  }
  function handleCancelError() {
    setNotice("Não foi possível cancelar o pedido. Tente novamente.");
  }

  if (view.kind === "loading") {
    return (
      <Card aria-busy="true" aria-label="Carregando o pedido">
        <CardHeader>
          <div className="h-5 w-40 animate-pulse rounded bg-muted" />
          <div className="h-4 w-64 animate-pulse rounded bg-muted" />
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="h-8 w-36 animate-pulse rounded bg-muted" />
          <div className="h-10 w-full animate-pulse rounded bg-muted" />
        </CardContent>
      </Card>
    );
  }

  if (view.kind === "notFound") {
    return <OrderNotFound />;
  }

  if (view.kind === "error") {
    return (
      <Alert variant="destructive">
        <AlertCircle aria-hidden="true" />
        <AlertTitle>Não foi possível carregar o pedido.</AlertTitle>
        <AlertDescription className="flex flex-col items-start gap-3">
          <span>Verifique sua conexão e tente de novo.</span>
          <Button type="button" variant="outline" className="h-11" onClick={retry}>
            <RefreshCw aria-hidden="true" />
            Tentar novamente
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Pedido</CardTitle>
        <CardDescription className="font-mono break-all">{orderId}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <div
          ref={statusRef}
          tabIndex={-1}
          aria-live="polite"
          aria-atomic="true"
          className="flex flex-wrap items-center gap-2 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span className="text-sm text-muted-foreground">Status atual:</span>
          <StatusBadge status={view.status} />
        </div>
        <OrderTimeline status={view.status} />
        <ConnectionIndicator />
        {notice && (
          <Alert variant="destructive" role="alert">
            <AlertCircle aria-hidden="true" />
            <AlertTitle>{notice}</AlertTitle>
          </Alert>
        )}
        {canCancel(view.status) && (
          <div className="flex justify-end">
            <CancelOrderDialog
              orderId={orderId}
              onCancelled={handleCancelled}
              onConflict={handleConflict}
              onNotFound={() => setView({ kind: "notFound" })}
              onError={handleCancelError}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
