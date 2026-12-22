# Data Model: Usabilidade do frontend de pedidos

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

Esta feature **não muda** nenhuma entidade do domínio, o banco de dados nem
os contratos da API e dos eventos (FR-027). Os modelos abaixo existem só no
navegador. Eles reproduzem as regras do `Order` e do `OrderStatus` do
domínio, mas não as substituem.

## Contratos consumidos (sem mudanças)

| Chamada | Envio | Respostas tratadas |
|---|---|---|
| `POST /orders` | `{ customerId: guid, items: [{ productName, quantity, unitPrice, currency: "USD" }] }` | `201 { orderId }`. Qualquer outra resposta, ou falha de rede, vira `error` |
| `GET /orders/{id}` | — | `200 { orderId, status }` → `ok`; `404` → `notFound`; outra resposta ou falha de rede → `error` |
| `POST /orders/{id}/cancel` | — | `204` → `ok`; `404` → `notFound`; `409 { message }` → `conflict`; outra resposta ou falha de rede → `error` |
| Hub `/orderhub`, evento `OrderStatusChanged` | — | `(orderId, status)`. Eventos de outro `orderId` são ignorados (FR-013) |

A mensagem de texto do 409 vem em inglês, do domínio, e **não** aparece na
tela. A interface usa uma mensagem própria em português.

## Rascunho de pedido (tela Criar pedido)

| Campo | Tipo | Origem | Regra |
|---|---|---|---|
| `customerId` | GUID | Gerado ao montar a tela e pelo botão "Gerar outro cliente" | Nunca é digitado. Enviado completo |
| `customerShortId` | texto | Derivado: os 8 primeiros caracteres de `customerId`, em maiúsculas | Só exibido |
| `items[]` | lista | Digitado | Pelo menos 1 item. Não dá para remover o último |
| `items[].productName` | texto | Digitado | Depois de tirar os espaços das pontas, não pode ficar vazio. Mensagem: "Informe o nome do produto." |
| `items[].quantity` | inteiro | Digitado | Inteiro ≥ 1. Mensagem: "A quantidade deve ser um número inteiro maior ou igual a 1." |
| `items[].unitPrice` | decimal | Digitado | > 0, arredondado para 2 casas no cálculo e no envio. Mensagem: "O preço unitário deve ser maior que zero." |
| `items[].subtotal` | centavos | Derivado: `quantity × round2(unitPrice)` | Só exibido, formatado como `US$ 0,00` |
| `total` | centavos | Derivado: soma dos subtotais | Só exibido |
| `submitError` | texto ou vazio | Resultado de `createOrder` | Some no próximo envio. Os dados digitados nunca são limpos por um erro |

Valores iniciais: um item com nome vazio, quantidade 1 e preço vazio. Um
preço vazio é inválido, mas só aparece como erro depois da primeira
tentativa de envio.

**Momento da validação**: nada é validado antes do primeiro envio. Depois
dele, cada campo é validado de novo a cada alteração (research,
Decisão 3).

## Visão do status (tela Status)

### Rótulos e destaque

| `OrderStatus` (API) | Rótulo | Variante visual | Ícone | Pode cancelar? |
|---|---|---|---|---|
| `Created` | Criado | neutra | relógio | **Sim** |
| `PaymentPending` | Pagamento pendente | em andamento | carregando | **Sim** |
| `PaymentFailed` | Falha no pagamento | **alerta** | alerta | **Sim** |
| `Confirmed` | Confirmado | sucesso | check | Não |
| `Cancelled` | Cancelado | **destrutiva** | X | Não |
| desconhecido | "Status desconhecido" | neutra | ajuda | Não |

A coluna "Pode cancelar?" reproduz `Order.Cancel()`, que recusa só
`Cancelled` e `Confirmed`. Um status que o frontend não conhece (por
exemplo, um valor novo no enum) não quebra a tela e não permite cancelar.

### Linha do tempo

São três etapas fixas: **Criado → Pagamento pendente → Confirmado**. O
estado de cada etapa depende do status atual:

| Status atual | Criado | Pagamento pendente | Confirmado | Nota exibida |
|---|---|---|---|---|
| Created | atual | próxima | próxima | — |
| PaymentPending | concluída | atual | próxima | — |
| PaymentFailed | concluída | **falhou** | próxima | "O pagamento foi recusado. Uma nova tentativa pode acontecer automaticamente." |
| Confirmed | concluída | concluída | concluída (atual) | — |
| Cancelled | concluída | — | — | "Pedido cancelado." É o estado final: as etapas seguintes aparecem riscadas ou esmaecidas, com o texto "não realizada" |

Cada etapa expõe seu estado em texto (para leitores de tela) além do ícone
e da cor. A etapa atual tem `aria-current="step"`.

Transições que a tela precisa aceitar, porque o domínio permite:

```text
Created ──► PaymentPending ──► Confirmed
   │             │  ▲
   │             ▼  │ (nova tentativa)
   │        PaymentFailed
   │             │
   └──────► Cancelled ◄──┘   (de Created, PaymentPending ou PaymentFailed)
```

`PaymentFailed → PaymentPending` faz a linha do tempo voltar
(US2, cenário 3).

### Estado da conexão

| Estado interno | Quando | Texto | Visual |
|---|---|---|---|
| `connecting` | Primeira conexão em andamento | Conectando… | intermediário |
| `connected` | `start()` concluiu, ou `onreconnected` | Ao vivo | ativo |
| `reconnecting` | `onreconnecting` | Reconectando… | intermediário |
| `disconnected` | `start()` falhou, ou `onclose` | Offline, com a mensagem "As atualizações automáticas pararam. O status pode estar desatualizado: recarregue a página." | inativo |

Quando o estado volta a `connected` depois de `reconnecting`, a tela de
status busca o status de novo (FR-011).

### Status de um pedido: regra de atualização

- Toda atualização (consulta inicial, evento, nova consulta depois de
  reconectar ou de um 409, cancelamento com sucesso) passa por uma
  **versão**.
- Um evento incrementa a versão.
- Uma consulta só aplica o resultado se a versão não mudou desde que ela
  começou (research, Decisão 8).
- Um cancelamento com sucesso define `Cancelled` na hora. O evento
  correspondente, quando chegar, confirma o mesmo valor.

### Estados da tela

| Estado | Quando | O que aparece |
|---|---|---|
| carregando | Consultando pela primeira vez | Esqueleto do cartão de status |
| pronto | A consulta respondeu `ok` | Status, linha do tempo, indicador de conexão, botão Cancelar quando permitido |
| não encontrado | O id não é GUID, ou a consulta respondeu `notFound` | `OrderNotFound`, sem conectar ao hub |
| erro | A consulta respondeu `error` | Mensagem amigável e a ação "Tentar novamente", que repete a consulta |
