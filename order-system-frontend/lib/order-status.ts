// How each OrderStatus is presented on the status screen (spec 008, data-model
// "Rótulos e destaque" and "Linha do tempo"). Pure data: the components map the
// tone and icon names to classes and lucide icons.

export type StatusTone = "neutral" | "progress" | "warning" | "success" | "destructive";
export type StatusIcon = "clock" | "loader" | "alert" | "check" | "x" | "help";

export interface StatusPresentation {
  label: string;
  tone: StatusTone;
  icon: StatusIcon;
}

const presentations: Record<string, StatusPresentation> = {
  Created: { label: "Criado", tone: "neutral", icon: "clock" },
  PaymentPending: { label: "Pagamento pendente", tone: "progress", icon: "loader" },
  PaymentFailed: { label: "Falha no pagamento", tone: "warning", icon: "alert" },
  Confirmed: { label: "Confirmado", tone: "success", icon: "check" },
  Cancelled: { label: "Cancelado", tone: "destructive", icon: "x" },
};

const unknownStatus: StatusPresentation = {
  label: "Status desconhecido",
  tone: "neutral",
  icon: "help",
};

export function getStatusPresentation(status: string): StatusPresentation {
  return Object.hasOwn(presentations, status) ? presentations[status] : unknownStatus;
}

/** Mirrors Order.Cancel(): refused only for Cancelled and Confirmed (and unknown values). */
export function canCancel(status: string): boolean {
  return status === "Created" || status === "PaymentPending" || status === "PaymentFailed";
}

export type StepState = "done" | "current" | "upcoming" | "failed" | "cancelled";

export interface TimelineStep {
  key: "created" | "payment" | "confirmed";
  label: string;
  state: StepState;
  /** Gets aria-current="step": where the order is now. */
  isCurrent: boolean;
}

export interface Timeline {
  steps: TimelineStep[];
  note?: string;
}

function steps(
  created: StepState,
  payment: StepState,
  confirmed: StepState,
  current?: TimelineStep["key"],
): TimelineStep[] {
  const make = (key: TimelineStep["key"], label: string, state: StepState) => ({
    key,
    label,
    state,
    isCurrent: key === current,
  });
  return [
    make("created", "Criado", created),
    make("payment", "Pagamento pendente", payment),
    make("confirmed", "Confirmado", confirmed),
  ];
}

export function getTimeline(status: string): Timeline {
  switch (status) {
    case "Created":
      return { steps: steps("current", "upcoming", "upcoming", "created") };
    case "PaymentPending":
      return { steps: steps("done", "current", "upcoming", "payment") };
    case "PaymentFailed":
      return {
        steps: steps("done", "failed", "upcoming", "payment"),
        note: "O pagamento foi recusado. Uma nova tentativa pode acontecer automaticamente.",
      };
    case "Confirmed":
      // The last step is both done and the current position.
      return { steps: steps("done", "done", "done", "confirmed") };
    case "Cancelled":
      return { steps: steps("done", "cancelled", "cancelled"), note: "Pedido cancelado." };
    default:
      return { steps: steps("upcoming", "upcoming", "upcoming") };
  }
}
