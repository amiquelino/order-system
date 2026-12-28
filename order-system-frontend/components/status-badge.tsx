import {
  CircleCheck,
  CircleHelp,
  CircleX,
  Clock,
  LoaderCircle,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  getStatusPresentation,
  type StatusIcon,
  type StatusTone,
} from "@/lib/order-status";

// Explicit palette pairs (800-on-100 light, 200-on-950 dark) so every tone keeps
// AA text contrast in both color schemes (spec 008, FR-021).
export const toneClasses: Record<StatusTone, string> = {
  neutral: "bg-secondary text-secondary-foreground",
  progress: "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200",
  warning: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  success: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  destructive: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200",
};

export const statusIcons: Record<StatusIcon, LucideIcon> = {
  clock: Clock,
  loader: LoaderCircle,
  alert: TriangleAlert,
  check: CircleCheck,
  x: CircleX,
  help: CircleHelp,
};

export function StatusBadge({ status }: { status: string }) {
  const { label, tone, icon } = getStatusPresentation(status);
  const Icon = statusIcons[icon];
  return (
    <Badge className={cn("h-8 gap-1.5 px-3 text-sm", toneClasses[tone])}>
      <Icon aria-hidden="true" className={cn("size-4!", icon === "loader" && "motion-safe:animate-spin")} />
      {label}
    </Badge>
  );
}
