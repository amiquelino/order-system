"use client";

import { useState } from "react";
import { Ban } from "lucide-react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { cancelOrder } from "@/lib/orders-api";

interface CancelOrderDialogProps {
  orderId: string;
  onCancelled: () => void;
  onConflict: () => void;
  onNotFound: () => void;
  onError: () => void;
}

// Confirms before calling POST /orders/{id}/cancel (spec 008, US3). The dialog
// stays open while the request runs, so the person sees "Cancelando…" instead of
// a dialog that closes and then nothing happens; the outcome is reported to the
// parent, which shows the message next to the status.
export function CancelOrderDialog({
  orderId,
  onCancelled,
  onConflict,
  onNotFound,
  onError,
}: CancelOrderDialogProps) {
  const [open, setOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  async function confirm(event: React.MouseEvent) {
    // AlertDialogAction closes the dialog on click; keep it open until the API answers.
    event.preventDefault();
    if (cancelling) return;
    setCancelling(true);
    const result = await cancelOrder(orderId);
    setCancelling(false);
    setOpen(false);
    if (result.kind === "ok") onCancelled();
    else if (result.kind === "conflict") onConflict();
    else if (result.kind === "notFound") onNotFound();
    else onError();
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => !cancelling && setOpen(next)}>
      <AlertDialogTrigger asChild>
        <Button type="button" variant="destructive" className="h-11">
          <Ban aria-hidden="true" />
          Cancelar pedido
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Cancelar este pedido?</AlertDialogTitle>
          <AlertDialogDescription>Esta ação não pode ser desfeita.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="h-11" disabled={cancelling}>
            Voltar
          </AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            className="h-11"
            disabled={cancelling}
            onClick={confirm}
          >
            {cancelling ? "Cancelando…" : "Sim, cancelar pedido"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
