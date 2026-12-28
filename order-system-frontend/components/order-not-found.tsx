import Link from "next/link";
import { SearchX } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

// Shown for an order id that doesn't exist or isn't a GUID (spec 008, US4).
export function OrderNotFound() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <SearchX aria-hidden="true" className="size-5" />
          Pedido não encontrado
        </CardTitle>
        <CardDescription>Confira o endereço ou crie um novo pedido.</CardDescription>
      </CardHeader>
      <CardFooter>
        <Link href="/" className={cn(buttonVariants(), "h-11")}>
          Criar novo pedido
        </Link>
      </CardFooter>
    </Card>
  );
}
