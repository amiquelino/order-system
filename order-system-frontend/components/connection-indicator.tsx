"use client";

import { LoaderCircle, Radio, WifiOff } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useHubConnectionState, type ConnectionState } from "@/lib/signalr";

const presentation: Record<
  ConnectionState,
  { label: string; icon: typeof Radio; className: string; spin?: boolean }
> = {
  connected: {
    label: "Ao vivo",
    icon: Radio,
    className: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  },
  connecting: {
    label: "Conectando…",
    icon: LoaderCircle,
    className: "bg-secondary text-secondary-foreground",
    spin: true,
  },
  reconnecting: {
    label: "Reconectando…",
    icon: LoaderCircle,
    className: "bg-secondary text-secondary-foreground",
    spin: true,
  },
  disconnected: {
    label: "Offline",
    icon: WifiOff,
    className: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200",
  },
};

// Shows whether the status on screen is still being updated live (spec 008,
// FR-010, FR-024; data-model "Estado da conexão").
export function ConnectionIndicator() {
  const state = useHubConnectionState();
  const { label, icon: Icon, className, spin } = presentation[state];

  return (
    <div className="flex flex-col gap-3">
      <p className="flex items-center gap-2 text-sm" role="status">
        <span className="text-muted-foreground">Atualizações:</span>
        <Badge className={cn("h-7 gap-1.5 px-2.5", className)}>
          <Icon aria-hidden="true" className={cn(spin && "motion-safe:animate-spin")} />
          {label}
        </Badge>
      </p>
      {state === "disconnected" && (
        <Alert variant="destructive">
          <WifiOff aria-hidden="true" />
          <AlertTitle>Sem conexão em tempo real</AlertTitle>
          <AlertDescription>
            As atualizações automáticas pararam. O status pode estar desatualizado: recarregue a página.
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
