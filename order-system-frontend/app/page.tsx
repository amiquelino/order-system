import { CreateOrderForm } from "@/components/create-order-form";

export default function Home() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Novo pedido</h1>
        <p className="text-muted-foreground">
          Informe os itens e crie o pedido. Você acompanha o status em seguida.
        </p>
      </div>
      <CreateOrderForm />
    </div>
  );
}
