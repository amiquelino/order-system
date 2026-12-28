import { z } from "zod";

// Client-side validation for the create-order form (spec 008, FR-004;
// data-model "Rascunho de pedido"). Inputs arrive as strings from the fields and
// are coerced here, so the components never parse numbers themselves.

const quantity = z.coerce
  .number({ error: "A quantidade deve ser um número inteiro maior ou igual a 1." })
  .int({ error: "A quantidade deve ser um número inteiro maior ou igual a 1." })
  .min(1, { error: "A quantidade deve ser um número inteiro maior ou igual a 1." });

const unitPrice = z.coerce
  .number({ error: "O preço unitário deve ser maior que zero." })
  .gt(0, { error: "O preço unitário deve ser maior que zero." });

export const orderItemSchema = z.object({
  productName: z.string().trim().min(1, { error: "Informe o nome do produto." }),
  quantity,
  unitPrice,
});

export const orderFormSchema = z.object({
  items: z.array(orderItemSchema).min(1, { error: "Adicione pelo menos um item." }),
});

/** What the fields hold (strings while typing). */
export type OrderFormInput = z.input<typeof orderFormSchema>;
/** What a successful validation produces (trimmed name, numbers). */
export type OrderFormValues = z.output<typeof orderFormSchema>;

export const emptyItem = { productName: "", quantity: "1", unitPrice: "" };
