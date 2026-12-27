import { Circle, CircleCheck, CircleDot, CircleX, TriangleAlert, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { getTimeline, type StepState } from "@/lib/order-status";

// The three fixed steps of an order with the state of each spelled out in text,
// not only by icon and color (spec 008, FR-009; research Decision 10).

const stepStyles: Record<StepState, { icon: LucideIcon; srText: string; className: string }> = {
  done: {
    icon: CircleCheck,
    srText: "concluída",
    className: "text-emerald-800 dark:text-emerald-300",
  },
  current: {
    icon: CircleDot,
    srText: "atual",
    className: "font-semibold text-foreground",
  },
  upcoming: {
    icon: Circle,
    srText: "próxima",
    className: "text-muted-foreground",
  },
  failed: {
    icon: TriangleAlert,
    srText: "falhou",
    className: "rounded-md bg-amber-100 font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  },
  cancelled: {
    icon: CircleX,
    srText: "não realizada",
    className: "text-muted-foreground line-through",
  },
};

export function OrderTimeline({ status }: { status: string }) {
  const { steps, note } = getTimeline(status);
  const isCancelled = status === "Cancelled";

  return (
    <div className="flex flex-col gap-3">
      <ol aria-label="Etapas do pedido" className="flex flex-col gap-1 sm:flex-row sm:gap-2">
        {steps.map((step) => {
          const { icon: Icon, srText, className } = stepStyles[step.state];
          return (
            <li
              key={step.key}
              aria-current={step.isCurrent ? "step" : undefined}
              className={cn(
                "flex flex-1 items-center gap-2 px-2 py-2 text-sm",
                className,
                step.isCurrent && step.state !== "failed" && "rounded-md bg-muted",
              )}
            >
              <Icon aria-hidden="true" className="size-5 shrink-0" />
              <span>
                {step.label}
                <span className="sr-only">: {step.isCurrent && step.state === "done" ? "concluída, atual" : srText}</span>
              </span>
            </li>
          );
        })}
      </ol>
      {note && (
        <p
          className={cn(
            "rounded-md px-3 py-2 text-sm",
            isCancelled
              ? "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200"
              : "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
          )}
        >
          {note}
        </p>
      )}
    </div>
  );
}
