import { API_BASE_URL } from "./config";

// Thin client for the three existing Api endpoints (spec 008, data-model
// "Contratos consumidos"). Each call returns a typed result instead of throwing,
// so callers map every HTTP outcome the API actually produces to a message.

export interface OrderItemInput {
  productName: string;
  quantity: number;
  unitPrice: number;
}

export type CreateOrderResult =
  | { kind: "ok"; orderId: string }
  | { kind: "error" };

export type GetOrderStatusResult =
  | { kind: "ok"; status: string }
  | { kind: "notFound" }
  | { kind: "error" };

export type CancelOrderResult =
  | { kind: "ok" }
  | { kind: "notFound" }
  | { kind: "conflict" }
  | { kind: "error" };

const CURRENCY = "USD";

export async function createOrder(
  customerId: string,
  items: OrderItemInput[],
): Promise<CreateOrderResult> {
  try {
    const response = await fetch(`${API_BASE_URL}/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerId,
        items: items.map((item) => ({ ...item, currency: CURRENCY })),
      }),
    });
    if (!response.ok) return { kind: "error" };
    const data: { orderId?: unknown } = await response.json();
    return typeof data.orderId === "string"
      ? { kind: "ok", orderId: data.orderId }
      : { kind: "error" };
  } catch {
    return { kind: "error" };
  }
}

export async function getOrderStatus(
  orderId: string,
): Promise<GetOrderStatusResult> {
  try {
    const response = await fetch(
      `${API_BASE_URL}/orders/${encodeURIComponent(orderId)}`,
      { cache: "no-store" },
    );
    if (response.status === 404) return { kind: "notFound" };
    if (!response.ok) return { kind: "error" };
    const data: { status?: unknown } = await response.json();
    return typeof data.status === "string"
      ? { kind: "ok", status: data.status }
      : { kind: "error" };
  } catch {
    return { kind: "error" };
  }
}

export async function cancelOrder(orderId: string): Promise<CancelOrderResult> {
  try {
    const response = await fetch(
      `${API_BASE_URL}/orders/${encodeURIComponent(orderId)}/cancel`,
      { method: "POST" },
    );
    if (response.ok) return { kind: "ok" };
    if (response.status === 404) return { kind: "notFound" };
    if (response.status === 409) return { kind: "conflict" };
    return { kind: "error" };
  } catch {
    return { kind: "error" };
  }
}
