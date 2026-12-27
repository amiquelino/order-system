"use client";

import { useId, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Plus, RefreshCw, Trash2 } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { formatUsd, fromCents, subtotalCents, toCents, totalCents } from "@/lib/money";
import {
  emptyItem,
  orderFormSchema,
  type OrderFormInput,
  type OrderFormValues,
} from "@/lib/order-form-schema";
import { createOrder } from "@/lib/orders-api";

const SUBMIT_ERROR =
  "Não foi possível criar o pedido. Verifique sua conexão e tente novamente.";

// True only after hydration, without a setState-in-effect: the server snapshot is
// false, so anything random rendered behind it never mismatches (research Decision 5).
const noopSubscribe = () => () => {};
function useIsClient() {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

function shortId(id: string) {
  return id.replaceAll("-", "").slice(0, 8).toUpperCase();
}

function toNumber(value: unknown) {
  return typeof value === "number" ? value : Number(String(value ?? "").replace(",", "."));
}

export function CreateOrderForm() {
  const router = useRouter();
  const isClient = useIsClient();
  // Element ids must match between server and client; useFieldArray ids are random.
  const baseId = useId();
  const [customerId, setCustomerId] = useState(() => crypto.randomUUID());
  const [submitError, setSubmitError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const form = useForm<OrderFormInput, unknown, OrderFormValues>({
    resolver: zodResolver(orderFormSchema),
    defaultValues: { items: [{ ...emptyItem }] },
    mode: "onSubmit",
    reValidateMode: "onChange",
    shouldFocusError: true,
  });
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "items" });
  const watchedItems = useWatch({ control: form.control, name: "items" }) ?? [];

  const lineCents = watchedItems.map((item) =>
    subtotalCents(toNumber(item?.quantity), toNumber(item?.unitPrice)),
  );
  const orderTotal = totalCents(
    watchedItems.map((item) => ({
      quantity: toNumber(item?.quantity),
      unitPrice: toNumber(item?.unitPrice),
    })),
  );
  const isSubmitting = form.formState.isSubmitting;

  async function onSubmit(values: OrderFormValues) {
    // Guards against a double click landing before React re-renders the
    // disabled button (spec 008, US1 scenario 7).
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitError(null);
    try {
      const result = await createOrder(
        customerId,
        values.items.map((item) => ({
          productName: item.productName,
          quantity: item.quantity,
          unitPrice: fromCents(toCents(item.unitPrice)),
        })),
      );
      if (result.kind === "ok") {
        router.push(`/status/${result.orderId}`);
        return;
      }
      // Keep everything typed so the person can just try again (FR-006).
      setSubmitError(SUBMIT_ERROR);
    } finally {
      submittingRef.current = false;
    }
  }

  return (
    <form
      // handleSubmit is called inside the event, not during render, because
      // onSubmit reads submittingRef (react-hooks/refs).
      onSubmit={(event) => form.handleSubmit(onSubmit)(event)}
      noValidate
      className="flex flex-col gap-6"
    >
      <Card>
        <CardHeader>
          <CardTitle>Cliente de teste</CardTitle>
          <CardDescription>
            O pedido é criado para este cliente. Gere outro para simular um cliente diferente.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm">
            <span className="text-muted-foreground">Código: </span>
            <span className="font-mono text-base font-semibold" aria-live="polite">
              {isClient ? shortId(customerId) : "carregando…"}
            </span>
          </p>
          <Button
            type="button"
            variant="outline"
            className="h-11"
            disabled={!isClient || isSubmitting}
            onClick={() => setCustomerId(crypto.randomUUID())}
          >
            <RefreshCw aria-hidden="true" />
            Gerar outro cliente
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Itens do pedido</CardTitle>
          <CardDescription>Valores em dólares americanos (US$).</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          {fields.map((item, index) => {
            const prefix = `${baseId}-item-${index}`;
            return (
              <FieldSet key={item.id} className="rounded-lg border p-4">
                <FieldLegend variant="label">Item {index + 1}</FieldLegend>
                <FieldGroup className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_7rem_9rem]">
                  <Controller
                    control={form.control}
                    name={`items.${index}.productName`}
                    render={({ field, fieldState }) => (
                      <Field data-invalid={fieldState.invalid}>
                        <FieldLabel htmlFor={`${prefix}-name`}>Nome do produto</FieldLabel>
                        <Input
                          {...field}
                          value={String(field.value ?? "")}
                          id={`${prefix}-name`}
                          className="h-11"
                          autoComplete="off"
                          aria-invalid={fieldState.invalid}
                          aria-describedby={fieldState.invalid ? `${prefix}-name-error` : undefined}
                        />
                        <FieldError id={`${prefix}-name-error`} errors={[fieldState.error]} />
                      </Field>
                    )}
                  />
                  <Controller
                    control={form.control}
                    name={`items.${index}.quantity`}
                    render={({ field, fieldState }) => (
                      <Field data-invalid={fieldState.invalid}>
                        <FieldLabel htmlFor={`${prefix}-quantity`}>Quantidade</FieldLabel>
                        <Input
                          {...field}
                          value={String(field.value ?? "")}
                          id={`${prefix}-quantity`}
                          type="number"
                          inputMode="numeric"
                          min={1}
                          step={1}
                          className="h-11"
                          aria-invalid={fieldState.invalid}
                          aria-describedby={fieldState.invalid ? `${prefix}-quantity-error` : undefined}
                        />
                        <FieldError id={`${prefix}-quantity-error`} errors={[fieldState.error]} />
                      </Field>
                    )}
                  />
                  <Controller
                    control={form.control}
                    name={`items.${index}.unitPrice`}
                    render={({ field, fieldState }) => (
                      <Field data-invalid={fieldState.invalid}>
                        <FieldLabel htmlFor={`${prefix}-price`}>Preço unitário (US$)</FieldLabel>
                        <Input
                          {...field}
                          value={String(field.value ?? "")}
                          id={`${prefix}-price`}
                          type="number"
                          inputMode="decimal"
                          min={0.01}
                          step={0.01}
                          className="h-11"
                          aria-invalid={fieldState.invalid}
                          aria-describedby={fieldState.invalid ? `${prefix}-price-error` : undefined}
                        />
                        <FieldError id={`${prefix}-price-error`} errors={[fieldState.error]} />
                      </Field>
                    )}
                  />
                </FieldGroup>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm">
                    <span className="text-muted-foreground">Subtotal: </span>
                    <span className="font-medium tabular-nums">{formatUsd(lineCents[index] ?? 0)}</span>
                  </p>
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-11"
                    disabled={fields.length === 1 || isSubmitting}
                    onClick={() => remove(index)}
                    aria-label={`Remover item ${index + 1}`}
                  >
                    <Trash2 aria-hidden="true" />
                    Remover item
                  </Button>
                </div>
              </FieldSet>
            );
          })}
          <Button
            type="button"
            variant="outline"
            className="h-11 self-start"
            disabled={isSubmitting}
            onClick={() => append({ ...emptyItem }, { shouldFocus: true })}
          >
            <Plus aria-hidden="true" />
            Adicionar item
          </Button>
        </CardContent>
        <CardFooter className="flex items-baseline justify-between gap-3 border-t">
          <span className="font-medium">Total do pedido</span>
          <span className="text-xl font-semibold tabular-nums" aria-live="polite">
            {formatUsd(orderTotal)}
          </span>
        </CardFooter>
      </Card>

      {submitError && (
        <Alert variant="destructive" role="alert">
          <AlertCircle aria-hidden="true" />
          <AlertTitle>O pedido não foi criado</AlertTitle>
          <AlertDescription>{submitError}</AlertDescription>
        </Alert>
      )}

      <Button
        type="submit"
        className="h-11 self-stretch sm:self-end"
        disabled={!isClient || isSubmitting}
      >
        {isSubmitting ? "Criando pedido…" : "Criar pedido"}
      </Button>
    </form>
  );
}
