import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Generic 404 for any unknown URL (spec 008, FR-019).
export default function NotFound() {
  return (
    <div className="flex flex-col items-start gap-4">
      <h1 className="text-2xl font-semibold tracking-tight">Página não encontrada</h1>
      <p className="text-muted-foreground">O endereço que você abriu não existe.</p>
      <Link href="/" className={cn(buttonVariants(), "h-11")}>
        Criar novo pedido
      </Link>
    </div>
  );
}
