# Implementation Plan: Usabilidade do frontend de pedidos

**Branch**: `008-melhorar-a-usabilidade-do` | **Date**: 2026-12-22 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/008-melhorar-a-usabilidade-do/spec.md`

**Note**: This template is filled in by the `/speckit-plan` skill; its definition describes the execution workflow.

## Summary

Reescrever as duas telas do `order-system-frontend` com Tailwind CSS v4 e
componentes do shadcn/ui, sem mudar o backend. O trabalho se divide em
quatro partes.

**Estilos e base**:

- Tailwind pelo plugin PostCSS, como manda a documentação do Next 16.
- shadcn/ui iniciado pelo CLI, com exatamente os componentes do pedido mais
  `label` (exigido pelo Form) e `alert` (mensagens).
- Dark mode por media query, seguindo o sistema.
- Layout em pt-BR.

**Criar pedido**:

- Form do shadcn (react-hook-form + zod) com `useFieldArray`.
- Mensagens em português junto a cada campo, foco no primeiro erro, e
  validação de novo a cada alteração depois do primeiro envio.
- Subtotais e total calculados em centavos e formatados como `US$ 1.234,50`.
- Cliente de teste gerado depois de montar a tela (evita o erro de
  hidratação) e exibido em forma curta, com botão para gerar outro.
- Erros da API viram mensagens amigáveis, sem perder o que foi digitado.

**Status**:

- Rótulos em português e linha do tempo acessível (`<ol>`, ícone e texto),
  com falha e cancelamento em destaque.
- Indicador Ao vivo / Reconectando… / Offline, alimentado por um pequeno
  store em `lib/signalr.ts`. Os callbacks de reconexão do SignalR não podem
  ser removidos, então são registrados uma vez só.
- Nova consulta do status ao reconectar, com uma regra de versão para que
  uma consulta antiga não sobrescreva um evento novo.
- Cancelar com AlertDialog, tratando 409 (mensagem e nova consulta), 404 e
  erro.
- "Pedido não encontrado" dentro da página: o `notFound()` do Next 16 só
  funciona no servidor, e a consulta acontece no navegador. Um
  `app/not-found.tsx` cobre URLs desconhecidas.

**Teste**: o E2E passa a localizar os campos por label e papel em português,
e espera "Confirmado" e "Ao vivo".

Ver [research.md](./research.md), Decisões 1 a 13.

## Technical Context

**Language/Version**: TypeScript 5, React 19.2.4, Next.js 16.4.5 (App Router), Node.js 24 no CI

**Primary Dependencies**:

- **Novas, runtime** (as que vêm com os componentes do shadcn):
  - react-hook-form, zod e @hookform/resolvers (form);
  - radix-ui (button, badge, label, alert-dialog);
  - class-variance-authority, clsx e tailwind-merge (`cn`);
  - lucide-react (ícones).
- **Novas, desenvolvimento**: tailwindcss, @tailwindcss/postcss,
  tw-animate-css.
- **Mantida**: @microsoft/signalr.

**Storage**: N/A. O estado fica só no navegador, sem armazenamento persistente (research, Decisão 5)

**Testing**: O E2E existente (xUnit + Microsoft.Playwright via Aspire.Hosting.Testing) é atualizado, mantendo o fluxo principal (research, Decisão 11). O CI do frontend continua rodando `npm run lint` e `npm run build`. Não há camada de testes de componentes (research, Decisão 12, e Complexity Tracking). Os demais comportamentos são validados pelo [quickstart.md](./quickstart.md)

**Target Platform**: Navegadores atuais (Chrome, Firefox, Safari, Edge), de 360 px de largura em diante, nos modos claro e escuro do sistema

**Project Type**: Frontend apenas. Mudança visual e de comportamento das duas telas existentes, mais uma tela de 404. Nenhum projeto, porta, adapter ou contrato novo no backend

**Performance Goals**: Nenhum além dos critérios da spec. O status deve estar atualizado em até 5 s depois de reconectar (SC-006)

**Constraints**:

- O contrato da API e dos eventos não muda (FR-027).
- Tailwind v4 e shadcn/ui são impostos pelo pedido.
- Contraste WCAG 2.1 AA nos dois modos.
- Nenhum texto em inglês na interface.
- Nenhum componente ou dependência além do que é necessário: sem
  `next-themes`, `sonner`, bibliotecas de stepper ou pacotes de
  acessibilidade no E2E.

**Scale/Scope**:

- **Telas**: 2 reescritas (`app/page.tsx`, `app/status/[id]/page.tsx`) e 1
  nova (`app/not-found.tsx`).
- **Componentes de tela**: cerca de 6 em `components/`.
- **Componentes do shadcn**: 8 em `components/ui/`.
- **Módulos de lógica**: 4 novos em `lib/` e mais `lib/signalr.ts` alterado.
- **Configuração**: `globals.css`, `layout.tsx`, `postcss.config.mjs` e
  `components.json`.
- **Teste**: 1 arquivo E2E.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Hexagonal Boundaries Are Inviolable**: ✅ Não se aplica, e nada é
  violado. Nenhum projeto .NET de domínio, aplicação ou adapter muda. O
  frontend continua falando com o backend só pelos contratos HTTP e SignalR
  existentes (FR-027).
- **II. Ports Are Discovered From the Core, Not the Adapter**: ✅ Não se
  aplica. Não há porta nova.
  - `lib/orders-api.ts` é um cliente do contrato que já existe.
  - Os nomes dos resultados vêm das respostas reais da API, e não de um
    formato inventado: `ok`, `notFound`, `conflict`, `error`.
- **III. The Test Pyramid Mirrors the Architecture**: ⚠️ **Em tensão, e
  registrado.** A pirâmide prevê testes na camada que pode quebrar.
  - **O que fica sem teste automatizado**: o frontend ganha lógica própria
    (validação, cálculo em centavos, mapeamento de status e de
    cancelamento, regra de versão) que só o quickstart manual verifica.
  - **O que o E2E cobre**: só o fluxo principal, como a Constituição manda.
  - **Mitigação**: a lógica fica isolada em módulos puros de `lib/`, para que
    uma camada de testes possa ser acrescentada sem refatorar.

  Ver Complexity Tracking.
- **IV. No Speculative Abstraction**: ✅ Coerente.
  - **Nada além do pedido**: as dependências novas são exatamente as que
    os componentes pedidos exigem, segundo o registro do shadcn. O único
    componente fora da lista é `alert`: um arquivo, sem dependência nova,
    para exibir erros (Decisão 9). Sem seletor de tema, sem toasts, sem
    persistência do cliente de teste, sem botão de reconectar.
  - **O store de conexão** existe por uma limitação real da API do SignalR
    (Decisão 7).
  - **`lib/orders-api.ts`** reúne três chamadas usadas em duas telas. Não é
    uma camada genérica de HTTP.
- **V. Every State Transition Announces Itself**: ✅ Coerente.
  - **Nenhum handler muda**: a tela de status continua dependendo do
    `OrderStatusChangedEvent` como sinal único de mudança.
  - **A nova consulta ao reconectar complementa o evento**, sem
    substituí-lo. Ela cobre eventos perdidos enquanto o cliente estava fora,
    algo que o servidor não reenvia.
  - **O cancelamento** usa o comando existente, que já publica o evento.
- **VI. Match the Project's Existing Idiom Before Reaching for a
  Framework's**: ✅ Coerente.
  - **O framework foi pedido**: o Form do shadcn (react-hook-form) substitui
    a validação feita à mão porque o pedido o nomeia, e porque reimplementar
    as mensagens acessíveis e o foco no primeiro erro sairia mais caro.
  - **O que é feito à mão** fica pequeno e justificado: a linha do tempo
    (o shadcn não tem stepper) e o store de conexão (a API do SignalR não
    resolve o problema).

**Re-check depois da Fase 1**: Sem mudanças. O data-model não acrescentou
entidade de backend nem contrato. A única tensão continua sendo a do
Princípio III, registrada abaixo.

## Project Structure

### Documentation (this feature)

```text
specs/008-melhorar-a-usabilidade-do/
├── spec.md              # /speckit-specify
├── plan.md              # Este arquivo
├── research.md          # Fase 0: Decisões 1–13
├── data-model.md        # Fase 1: modelos do cliente, mapeamento de status, estados da conexão, contratos consumidos
├── quickstart.md        # Fase 1: guia de validação manual + E2E
└── tasks.md             # Fase 2 (/speckit-tasks)
```

Não há `contracts/`: a feature não expõe interface nova. Os contratos que
ela consome estão em [data-model.md](./data-model.md).

### Source Code (repository root)

```text
order-system-frontend/
├── package.json                     # dependências novas (Technical Context)
├── postcss.config.mjs               # NOVO: @tailwindcss/postcss (Decisão 1)
├── components.json                  # NOVO: config do shadcn (Decisão 1)
├── app/
│   ├── globals.css                  # @import "tailwindcss", tokens do shadcn, dark por media query (Decisões 1–2)
│   ├── layout.tsx                   # lang="pt-BR", título, cabeçalho "Novo pedido", container; sem suppressHydrationWarning (Decisão 13)
│   ├── page.tsx                     # renderiza <CreateOrderForm />
│   ├── not-found.tsx                # NOVO: 404 genérico em português (FR-019; Decisão 6)
│   └── status/[id]/page.tsx         # valida o GUID; renderiza <OrderStatusView /> ou <OrderNotFound />
├── components/
│   ├── ui/                          # NOVO, gerado pelo shadcn: form, input, button, card, badge, alert-dialog, label, alert
│   ├── create-order-form.tsx        # NOVO: US1
│   ├── order-status-view.tsx        # NOVO: US2 (consulta, evento, versão, nova consulta ao reconectar)
│   ├── order-timeline.tsx           # NOVO: linha do tempo acessível (Decisão 10)
│   ├── connection-indicator.tsx     # NOVO: Ao vivo / Conectando… / Reconectando… / Offline (Decisão 7)
│   ├── cancel-order-dialog.tsx      # NOVO: US3 (AlertDialog, 409/404/erro)
│   └── order-not-found.tsx          # NOVO: US4
└── lib/
    ├── config.ts                    # sem mudança
    ├── utils.ts                     # NOVO, gerado pelo shadcn: cn()
    ├── signalr.ts                   # + store do estado da conexão e useHubConnectionState (Decisão 7)
    ├── orders-api.ts                # NOVO: createOrder / getOrderStatus / cancelOrder com resultado tipado (Decisão 9)
    ├── order-form-schema.ts         # NOVO: schema zod com mensagens em pt-BR (Decisão 3)
    ├── order-status.ts              # NOVO: rótulos, variantes, linha do tempo, canCancel (data-model)
    └── money.ts                     # NOVO: centavos e formatUsd (Decisão 4)

tests/OrderSystem.EndToEndTests/
└── CreateOrderE2ETests.cs           # seletores por label e papel em pt-BR; espera "Confirmado" e "Ao vivo" (Decisão 11)
```

**Structure Decision**: A estrutura padrão do shadcn com Next
(`components/ui/` e `lib/utils.ts`) se soma às pastas `app/` e `lib/` que
já existem. Os componentes das telas ficam em `components/`, um por
responsabilidade da spec. A lógica sem React fica em `lib/` (Decisão 12).
Nenhum projeto .NET muda além do teste E2E. O backend fica para a spec 009.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| **Princípio III**: a lógica nova do frontend (validação, cálculo em centavos, mapeamento de status e de cancelamento, regra de versão) não tem testes automatizados na sua camada. Só o E2E do fluxo principal e o quickstart manual a cobrem | O pedido limita os testes à atualização do E2E. O frontend não tem camada de testes hoje, e criá-la (escolha do runner, configuração, convenções) é uma decisão de projeto que merece pedido próprio | Aumentar o E2E para cobrir validação, 409, 404 e conexão contraria o Princípio III (E2E só para o fluxo principal) e deixaria o CI mais lento e instável. Ficou decidido manter a lógica em módulos puros de `lib/`. Assim, uma camada como Vitest para `lib/*` pode ser acrescentada depois sem refatorar, e é a primeira recomendação de acompanhamento |
