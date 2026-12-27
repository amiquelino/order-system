"use client";

import { useParams } from "next/navigation";

import { OrderNotFound } from "@/components/order-not-found";
import { OrderStatusView } from "@/components/order-status-view";

// A malformed id can't be an order: show "não encontrado" without calling the API
// or the hub (spec 008, FR-018).
const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function OrderStatusPage() {
  const { id } = useParams<{ id: string }>();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">Status do pedido</h1>
      {/* key: a different order id starts from a clean state and version. */}
      {GUID.test(id) ? <OrderStatusView key={id} orderId={id} /> : <OrderNotFound />}
    </div>
  );
}
