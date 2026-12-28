// Money math for the create-order screen (spec 008, research Decision 4).
// Everything is computed in integer cents so the displayed subtotals always add up
// to the displayed total, and the price sent to the API is the one on screen.

const usd = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "USD" });

/** Rounds a price to 2 decimal places and returns it as integer cents. */
export function toCents(price: number): number {
  // Number.EPSILON nudges values like 1.005 (stored as 1.00499...) to round up.
  return Number.isFinite(price) ? Math.round((price + Number.EPSILON) * 100) : 0;
}

/** Converts cents back to the decimal amount the API expects. */
export function fromCents(cents: number): number {
  return cents / 100;
}

export function subtotalCents(quantity: number, unitPrice: number): number {
  if (!Number.isInteger(quantity) || quantity < 0) return 0;
  return quantity * toCents(unitPrice);
}

export function totalCents(
  items: ReadonlyArray<{ quantity: number; unitPrice: number }>,
): number {
  return items.reduce(
    (sum, item) => sum + subtotalCents(item.quantity, item.unitPrice),
    0,
  );
}

/** Formats cents as Brazilian-formatted US dollars, e.g. "US$ 1.234,50". */
export function formatUsd(cents: number): string {
  return usd.format(fromCents(cents));
}
