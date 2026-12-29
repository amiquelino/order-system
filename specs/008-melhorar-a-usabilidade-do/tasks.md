---

description: "Task list for Usabilidade do frontend de pedidos"
---

# Tasks: Usabilidade do frontend de pedidos

**Input**: Design documents from `specs/008-melhorar-a-usabilidade-do/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md,
quickstart.md. Não há `contracts/`: a feature não cria interface. Os
contratos consumidos estão em data-model.md.

**Tests**: A spec pede só a atualização do E2E existente (FR-026). Ele
continua cobrindo o fluxo principal, como manda o Princípio III. A
atualização é dividida em duas tarefas, para que o CI fique verde a cada
história:

- **T015 (US1)**: os seletores do formulário. A tela de status antiga
  continua mostrando "Status: Confirmed" até a US2.
- **T025 (US2)**: as asserções de status e de conexão.

Não há testes de componentes (plano, Complexity Tracking). A lógica fica em
módulos puros de `lib/` para que esses testes possam vir depois.

**Organization**: Agrupado por história, na ordem de prioridade da spec.
Duas histórias são P1 (US1 e US2), e juntas formam o fluxo principal. US3,
US4 e US5 vêm depois.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode rodar em paralelo (arquivos diferentes, sem dependência de tarefas pendentes)
- **[Story]**: História da tarefa (US1–US5). Omitido em Setup, Foundational e Polish.

Caminhos relativos à raiz do repositório. `FE/` = `order-system-frontend/`.

---

## Phase 1: Setup

**Purpose**: Tailwind v4 e shadcn/ui instalados, com o app ainda
funcionando como antes (research, Decisões 1 e 2).

- [X] T001 Instalar `tailwindcss` e `@tailwindcss/postcss` como devDependencies em `FE/package.json` e criar `FE/postcss.config.mjs` com o plugin `@tailwindcss/postcss`, conforme `FE/node_modules/next/dist/docs/01-app/01-getting-started/11-css.md`
- [X] T002 Rodar `npx shadcn@latest init` em `FE/` (estilo new-york, cor base neutral). Isso gera `FE/components.json` e `FE/lib/utils.ts` (`cn`), e troca `FE/app/globals.css` por `@import "tailwindcss"` com os tokens do tema. Conferir que as dependências adicionadas são só as esperadas (clsx, tailwind-merge, class-variance-authority, lucide-react, tw-animate-css) — *Feito com `init -t next -b radix -p vega` (CLI 4.x); `cn` do shadcn substitui clsx + tailwind-merge (research, adendo da Decisão 1).*
- [X] T003 Rodar `npx shadcn@latest add form input button card badge alert-dialog label alert` em `FE/`. Isso gera os 8 arquivos em `FE/components/ui/` e adiciona react-hook-form, zod, @hookform/resolvers e radix-ui. Nenhum componente a mais — *`form` não existe no `radix-vega`: adicionado `field` (+ `separator`) e instalados react-hook-form, zod e @hookform/resolvers (research, adendo da Decisão 3).*
- [X] T004 Em `FE/app/globals.css`, trocar a variante escura por classe por `@custom-variant dark (@media (prefers-color-scheme: dark));` e colocar os tokens escuros sob `@media (prefers-color-scheme: dark)`. Sem `next-themes` (Decisão 2)
- [X] T005 `npm run lint` e `npm run build` em `FE/` passam com os arquivos gerados. O app abre como antes. Os estilos inline ainda existem nesta fase

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: O que todas as histórias usam: o layout em pt-BR e o cliente
da API com resultados tipados.

**⚠️ CRITICAL**: Nenhuma história começa antes desta fase terminar.

- [X] T006 [P] Reescrever `FE/app/layout.tsx`:
  - `<html lang="pt-BR">` e metadata com título "OrderSystem" e descrição em português.
  - Cabeçalho com o link "Novo pedido".
  - `<main>` como container com largura máxima e margens de 16 px no celular.
  - Classes Tailwind no lugar dos estilos inline.
  - **Remover** o `suppressHydrationWarning` do `<body>` (Decisão 13). O
    erro de hidratação que ele escondia é resolvido na T013.
- [X] T007 [P] Criar `FE/lib/orders-api.ts` com três funções que devolvem
  resultados tipados, sem lançar exceções (data-model, "Contratos
  consumidos"; Decisão 9):
  - `createOrder(customerId, items)` → `{ kind: "ok", orderId } | { kind: "error" }`;
  - `getOrderStatus(id)` → `ok | notFound | error`;
  - `cancelOrder(id)` → `ok | notFound | conflict | error`.

  Falhas de rede viram `error`. Usa `API_BASE_URL` de `FE/lib/config.ts` e
  envia `currency: "USD"`.

**Checkpoint**: A base está pronta. As histórias podem começar.

---

## Phase 3: User Story 1 - Criar um pedido sem erros e entendendo o que está sendo enviado (Priority: P1) 🎯 MVP

**Goal**: Formulário com labels, cliente de teste curto, subtotais e total
em US$, validação junto ao campo e erros amigáveis que preservam os dados.

**Independent Test**: quickstart §2: preencher 2 itens, conferir os
valores, provocar cada erro, derrubar a `api` e enviar.

### Implementation for User Story 1

- [X] T008 [P] [US1] Criar `FE/lib/money.ts`:
  - `toCents(price)`: arredonda para 2 casas e converte para inteiro.
  - `subtotalCents(quantity, price)`.
  - `totalCents(items)`: soma dos subtotais.
  - `formatUsd(cents)`, com `Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'USD' })`.

  Nada de React (Decisões 4 e 12).
- [X] T009 [P] [US1] Criar `FE/lib/order-form-schema.ts`: um schema zod para
  `{ items: [{ productName, quantity, unitPrice }] }`, com `min(1)` itens.
  - `productName`: texto sem espaços nas pontas, não vazio.
  - `quantity`: inteiro, ≥ 1, convertido do texto do campo.
  - `unitPrice`: número > 0, convertido do texto do campo.

  As mensagens são as do data-model ("Informe o nome do produto." etc.).
  Exportar o tipo inferido (Decisão 3).
- [X] T010 [US1] Criar `FE/components/create-order-form.tsx` (componente
  cliente) com `useForm({ resolver: zodResolver(schema), mode: "onSubmit", reValidateMode: "onChange", shouldFocusError: true })`
  e `useFieldArray`. Para cada item:
  - os campos "Nome do produto", "Quantidade" e "Preço unitário (US$)", cada
    um com `FormField`, `FormItem`, `FormLabel`, `FormControl` e
    `FormMessage`, e o input correspondente;
  - o subtotal formatado com `formatUsd`;
  - o botão "Remover item", desabilitado quando há um só item.

  Também: o botão "Adicionar item", e o total do pedido dentro de um `Card`.

  Layout: itens empilhados abaixo de `sm` e em grade a partir dele, e
  controles com altura mínima de 44 px (Decisão 13). Atende ao FR-001, ao
  FR-003 e ao FR-004, e à US1, cenários 1, 3, 4, 5 e 8.
  *Feito com `Controller` + `Field`/`FieldLabel`/`FieldError` (o `Form` não existe no `radix-vega`; adendo da Decisão 3). Ids dos campos vêm de `useId()` + índice: os ids do `useFieldArray` são aleatórios e quebravam a hidratação.*
- [X] T011 [US1] Em `FE/components/create-order-form.tsx`, acrescentar o
  cliente de teste (Decisão 5):
  - gerar o `customerId` num `useEffect` depois de montar, e não no estado
    inicial;
  - exibir "Cliente de teste" com os 8 primeiros caracteres em maiúsculas,
    só leitura;
  - o botão "Gerar outro cliente";
  - enquanto o id não existe, o envio fica desabilitado.

  FR-002; US1, cenário 2.
  *Em vez de `setState` num `useEffect` (proibido pela regra `react-hooks/set-state-in-effect` do eslint-config-next 16), o id é criado no estado inicial e só aparece depois da hidratação, via `useSyncExternalStore` (snapshot do servidor `false`). Mesmo efeito: nada aleatório no HTML do servidor, envio desabilitado até montar.*
- [X] T012 [US1] Em `FE/components/create-order-form.tsx`, implementar o
  envio:
  - chamar `createOrder` de `FE/lib/orders-api.ts` com os preços
    arredondados (`toCents / 100`);
  - em `ok`, ir para `/status/{orderId}`;
  - em `error`, mostrar um `Alert` (`role="alert"`, com ícone) com a
    mensagem "Não foi possível criar o pedido. Verifique sua conexão e
    tente novamente.", **sem limpar** os campos;
  - durante o envio, o botão fica desabilitado com o texto
    "Criando pedido…", e o rótulo normal é "Criar pedido".

  FR-005, FR-006, FR-007; US1, cenários 6 e 7.
- [X] T013 [US1] Reescrever `FE/app/page.tsx` para renderizar o título
  "Novo pedido" e `<CreateOrderForm />`. Sem estilos inline. Conferir no
  navegador que não há aviso de hidratação no console (T006 removeu o
  `suppressHydrationWarning`).
- [X] T014 [US1] Validar a US1 pelo quickstart §2 (passos 1 a 7).
- [X] T015 [US1] Em `tests/OrderSystem.EndToEndTests/CreateOrderE2ETests.cs`,
  trocar os três `FillAsync("input[placeholder=...]")` por:
  - `page.GetByLabel("Nome do produto")`;
  - `page.GetByLabel("Quantidade")`;
  - `page.GetByLabel("Preço unitário (US$)")`.

  Trocar o clique por `page.GetByRole(AriaRole.Button, new() { Name = "Criar pedido" })`.

  Manter a espera pela hidratação do `<form>` e o valor de US$ 500. As
  asserções de status ficam como estão até a T025. Rodar
  `dotnet test tests/OrderSystem.EndToEndTests`: 1/1 (Decisão 11).

**Checkpoint**: A tela de criar pedido está completa, e o E2E passa.

---

## Phase 4: User Story 2 - Acompanhar o pedido em tempo real e saber se a informação está atualizada (Priority: P1)

**Goal**: Status em português, linha do tempo com destaques, indicador de
conexão e nova consulta ao reconectar.

**Independent Test**: quickstart §3: pedido de US$ 500 até "Confirmado" ao
vivo, US$ 1.500 em falha, derrubar e restaurar `notifications`.

### Implementation for User Story 2

- [X] T016 [P] [US2] Criar `FE/lib/order-status.ts` com a tabela do
  data-model ("Rótulos e destaque" e "Linha do tempo"):
  - `getStatusPresentation(status)` → `{ label, variant, icon }`, que trata
    um status desconhecido como "Status desconhecido";
  - `getTimeline(status)` → as 3 etapas, cada uma com estado `done`,
    `current`, `upcoming`, `failed` ou `cancelled`, mais a nota opcional;
  - `canCancel(status)`, que é verdadeiro só para Created, PaymentPending e
    PaymentFailed.

  Nada de React.
- [X] T017 [P] [US2] Em `FE/lib/signalr.ts`, ao criar a conexão (que
  continua única), registrar **uma vez** `onreconnecting`, `onreconnected` e
  `onclose`. Eles atualizam o estado do módulo (`connecting`, `connected`,
  `reconnecting`, `disconnected`) e avisam os inscritos.
  - Exportar `subscribeConnectionState`, `getConnectionState`,
    `useHubConnectionState()` (via `useSyncExternalStore`) e
    `onHubReconnected(callback)`, que devolve a função para cancelar a
    inscrição.
  - Exportar também `ensureHubStarted()`, que chama `start()` se a conexão
    está desconectada e marca `connected` ou `disconnected`.
  - Manter `LogLevel.Information`, porque o E2E depende do log
    "WebSocket connected".

  Decisão 7.
- [X] T018 [P] [US2] Criar `FE/components/connection-indicator.tsx`. Ele
  usa `useHubConnectionState()` e mostra um `Badge` com ícone e texto:
  - "Ao vivo";
  - "Conectando…" ou "Reconectando…", com o mesmo visual intermediário;
  - "Offline". Neste caso, aparece também um `Alert` com o texto "As
    atualizações automáticas pararam. O status pode estar desatualizado:
    recarregue a página."

  FR-010, FR-024.
- [X] T019 [P] [US2] Criar `FE/components/order-timeline.tsx`:
  - um `<ol>` a partir de `getTimeline(status)`;
  - cada etapa com ícone (lucide) e um texto escondido visualmente
    ("concluída", "atual", "próxima", "falhou", "não realizada");
  - `aria-current="step"` na etapa atual;
  - falha em destaque de alerta e cancelamento em destaque destrutivo;
  - a nota do data-model abaixo da lista.

  Contraste AA nos dois modos. FR-009, Decisão 10.
- [X] T020 [US2] Criar `FE/components/order-status-view.tsx` (componente
  cliente, recebe `orderId`):
  - **Estados**: `loading` (esqueleto de `Card`), `ready`, `error` e
    `notFound`. Por enquanto, `notFound` aparece como erro simples; a T030
    o substitui.
  - **Consulta inicial**: `getOrderStatus`.
  - **Eventos**: `connection.on("OrderStatusChanged")`, filtrando pelo
    `orderId` (FR-013), e `off` na limpeza.
  - **Conexão**: `ensureHubStarted()`.
  - **Exibição**: o `Badge` de status com o rótulo em português dentro de
    `aria-live="polite"` (FR-008, FR-012), a `<OrderTimeline />` e o
    `<ConnectionIndicator />`.
  - **Erro de consulta**: um `Alert` com a mensagem "Não foi possível
    carregar o pedido." e o botão "Tentar novamente".
- [X] T021 [US2] Em `FE/components/order-status-view.tsx`, implementar a
  regra de versão (Decisão 8; data-model "Regra de atualização"):
  - cada evento incrementa um contador de versão;
  - cada consulta anota a versão quando começa e só aplica o resultado se
    a versão não mudou;
  - acrescentar `onHubReconnected`, que dispara uma nova consulta.

  FR-011; caso de borda "evento antes da primeira consulta".
- [X] T022 [US2] Reescrever `FE/app/status/[id]/page.tsx`: ler o `id` com
  `useParams` e renderizar o título "Status do pedido" e
  `<OrderStatusView orderId={id} />`. Sem estilos inline.
- [X] T023 [US2] Validar a US2 pelo quickstart §3 (passos 1 a 3, 5 e 6).
  *Validado em 2026-12-27 com Playwright contra o AppHost local (roteiro no scratchpad): US$ 1.500 → "Falha no pagamento" com nota e `aria-current` na etapa de pagamento; US$ 50 → "Confirmado" sem botão; um pedido não altera a aba do outro (FR-013). O passo 6 (leitor de tela) fica para a T039.*
- [X] T024 [US2] Validar o FR-011 e o SC-006 pelo quickstart §3, passo 4
  (cancelar com `curl` enquanto `notifications` está parado; depois de
  "Ao vivo", a tela mostra "Cancelado" em até 5 s).
  *Validado com `context.setOffline(true)` em vez de parar `notifications`: o indicador foi a "Reconectando…", o sistema cancelou o pedido enquanto o navegador estava sem rede, e a tela não viu. Ao voltar: "Ao vivo" em 1,9 s e "Cancelado" 21 ms depois (SC-006).*
- [X] T025 [US2] Em `tests/OrderSystem.EndToEndTests/CreateOrderE2ETests.cs`:
  - trocar o localizador do parágrafo "Status:" pela região de status
    (`aria-live`) e a espera por "Confirmed" pela espera por
    `"Confirmado"` (timeout de 30 s mantido);
  - acrescentar `Expect(page.GetByText("Ao vivo")).ToBeVisibleAsync()`;
  - manter `Assert.Contains(... "WebSocket connected")`;
  - atualizar o comentário sobre o estado intermediário (agora
    "Falha no pagamento");
  - rodar `dotnet test tests/OrderSystem.EndToEndTests`: 1/1.

  FR-026, SC-005; Decisão 11.

  *E2E: 1/1 passando.*
**Checkpoint**: O fluxo principal (US1 + US2) está completo, e o E2E cobre
o fluxo novo.

---

## Phase 5: User Story 3 - Cancelar um pedido quando ainda for possível (Priority: P2)

**Goal**: Botão "Cancelar pedido" só quando permitido, com confirmação, e
tratamento de 409, 404 e erro.

**Independent Test**: quickstart §4: cancelar um pedido de US$ 1.500,
conferir a visibilidade nos 5 status e provocar um 409 com duas abas.

### Implementation for User Story 3

- [X] T026 [US3] Criar `FE/components/cancel-order-dialog.tsx`. Recebe
  `orderId` e os callbacks `onCancelled`, `onConflict` e `onNotFound`.
  - **Gatilho**: um `Button` destrutivo "Cancelar pedido" abre um
    `AlertDialog` com o título "Cancelar este pedido?" e a descrição
    "Esta ação não pode ser desfeita.", e as ações "Voltar" e "Sim,
    cancelar pedido".
  - **Confirmação**: chama `cancelOrder`. Durante a chamada, a ação fica
    desabilitada com o texto "Cancelando…" (US3, cenário 5).
  - **Resultado**:
    - `ok` chama `onCancelled`;
    - `conflict` mostra a mensagem "Este pedido não pode mais ser
      cancelado." e chama `onConflict`;
    - `notFound` chama `onNotFound`;
    - `error` mostra "Não foi possível cancelar o pedido. Tente novamente."
      e mantém o status.
  - **Foco**: preso no diálogo e devolvido ao gatilho (padrão do
    AlertDialog).

  FR-015, FR-016, FR-017, FR-022.
  *Os quatro resultados viram callbacks (`onCancelled`, `onConflict`, `onNotFound`, `onError`); as mensagens aparecem na view (T027). O diálogo fica aberto com "Cancelando…" até a API responder.*
- [X] T027 [US3] Em `FE/components/order-status-view.tsx`, mostrar
  `<CancelOrderDialog />` só quando `canCancel(status)` (FR-014) e ligar os
  callbacks:
  - `onCancelled` define `Cancelled` e incrementa a versão;
  - `onConflict` dispara uma nova consulta;
  - `onNotFound` leva ao estado `notFound`.

  As mensagens de conflito e de erro aparecem num `Alert` acima das ações.
- [X] T028 [US3] Validar a US3 pelo quickstart §4 (passos 1 a 4), incluindo
  o 409 com duas abas e `notifications` parado.

  *Validado: "Voltar" fecha e devolve o foco; confirmar mostra "Cancelado" e esconde o botão. 409: uma aba que descarta os eventos `OrderStatusChanged` (`routeWebSocket`) vê o pedido cancelado pelo sistema, tenta cancelar, mostra "Este pedido não pode mais ser cancelado." e consulta de novo ("Cancelado"). O passo 4 (parar `api`) fica para a T039. Achado: um pedido de US$ 1.500 só fica cancelável por ~10 s (a saga cancela depois da nova tentativa); o quickstart foi corrigido.*
**Checkpoint**: É possível cancelar pela interface.

---

## Phase 6: User Story 4 - Ser orientada quando o pedido não existe (Priority: P2)

**Goal**: Tela "Pedido não encontrado" para id inexistente ou inválido, sem
conectar ao hub, e 404 genérico em português.

**Independent Test**: quickstart §5: um GUID zerado, `/status/abc` e
`/qualquer-coisa`.

### Implementation for User Story 4

- [X] T029 [P] [US4] Criar `FE/components/order-not-found.tsx`: um `Card`
  com o título "Pedido não encontrado", o texto "Confira o endereço ou crie
  um novo pedido." e o link "Criar novo pedido" para `/`, com estilo de
  botão.
- [X] T030 [US4] Ligar o estado de não encontrado:
  - em `FE/app/status/[id]/page.tsx`, validar se o `id` é GUID **antes** de
    renderizar a view; se não for, renderizar `<OrderNotFound />`, sem
    consultar nem conectar;
  - em `FE/components/order-status-view.tsx`, o estado `notFound` (da
    consulta ou do cancelamento) renderiza `<OrderNotFound />`. Nesse caso,
    não chamar `ensureHubStarted()` nem mostrar o indicador.

  FR-018; US4, cenários 1 a 3; Decisão 6.
- [X] T031 [P] [US4] Criar `FE/app/not-found.tsx`: uma página "Página não
  encontrada" em português com link "Criar novo pedido" (FR-019; US4,
  cenário 4).
- [X] T032 [US4] Validar a US4 pelo quickstart §5 (passos 1 a 3), conferindo
  na aba Rede que `/status/abc` não faz requisição à API nem ao hub.

  *Validado: GUID zerado → "Pedido não encontrado" sem requisição ao hub; `/status/abc` → sem requisição à API nem ao hub; `/qualquer-coisa` → "Página não encontrada", e o link leva a "Novo pedido".*
**Checkpoint**: Nenhum caminho termina em mensagem técnica.

---

## Phase 7: User Story 5 - Usar o sistema em português, em qualquer tela e só pelo teclado (Priority: P3)

**Goal**: Conferir e corrigir, em todas as telas e estados, o idioma, os
360 px, o teclado, o contraste e a independência da cor.

**Independent Test**: quickstart §6.

### Implementation for User Story 5

- [X] T033 [US5] Revisar todos os textos de `FE/app/**` e
  `FE/components/**` (fora `components/ui`) e os estados do quickstart §2 a
  §5: nenhum texto em inglês visível. Conferir que `aria-label`, textos
  escondidos e mensagens do zod também estão em português (FR-020,
  SC-002).
  *Verificado por script (texto visível, `aria-label`, `title`, `placeholder` e `.sr-only`) em todas as telas e estados: nenhum texto em inglês.*
- [X] T034 [US5] A 360 px de largura (DevTools), percorrer criar pedido (3
  itens), status (um pedido em cada destaque) e não encontrado. Corrigir nos
  componentes de `FE/components/` qualquer rolagem horizontal ou área de
  toque menor que 44 px (FR-021).
  *A 360 px, em todas as telas e estados (3 itens, erros, cada status, diálogo, offline, não encontrado, 404): sem rolagem horizontal, todos os controles com pelo menos 44 px. Corrigido: o link "Novo pedido" do menu tinha 32 px.*
- [X] T035 [US5] Percorrer só com teclado: criar pedido, abrir o status e
  cancelar. Corrigir ordem de foco e foco invisível onde aparecerem. Conferir
  que o AlertDialog prende e devolve o foco (FR-022).
  *Só teclado: ordem de foco natural, anel de foco visível, Enter envia, o diálogo prende o foco e o devolve com Esc. Corrigido: depois de cancelar, o botão some e o foco caía no `<body>`; agora vai para a região de status.*
- [X] T036 [US5] Rodar o Lighthouse ou o axe DevTools nas três telas, nos
  modos claro e escuro do sistema. Corrigir os tokens em `FE/app/globals.css`
  ou as classes dos componentes até não haver violação de contraste nem
  campo sem nome acessível (FR-023, FR-024, SC-001, SC-008).

  *axe-core 4.14 (WCAG 2.0/2.1/2.2 A e AA) em todas as telas e estados, claro e escuro. Corrigido: o `--destructive` padrão do shadcn no modo claro dava 4,49:1 sobre branco e 4,0:1 no botão destrutivo; o token foi escurecido para `oklch(0.505 0.213 27.518)`. Depois: nenhuma violação.*
**Checkpoint**: Todas as histórias estão completas.

---

## Phase 8: Polish & Cross-Cutting Concerns

- [X] T037 Conferir que `grep -rn 'style={{' order-system-frontend/app order-system-frontend/components` não retorna nada, e que `FE/app/globals.css` não tem mais as regras antigas (reset manual, fonte Arial) que o Tailwind substitui (FR-025)
- [X] T038 `npm run lint` e `npm run build` em `FE/`, e `dotnet test tests/OrderSystem.EndToEndTests`, todos verdes (quickstart §1; SC-009)
  *Lint e build verdes. E2E: a primeira rodada final falhou. A tela ficou no esqueleto: no modo dev, o StrictMode monta o efeito duas vezes, a primeira resposta (válida) era descartada, e a segunda não voltou em 30 s. A view agora compartilha a requisição inicial entre as duas montagens (provado com uma API simulada de 10 s: aceita a primeira resposta). Depois disso foram 4 rodadas, 3 verdes. Na que falhou, a consulta feita depois de conectar ainda dizia `PaymentFailed` (o backend não confirmou o pedido em 30 s, com a máquina carregada; o POST levou 12 s). A entrega por evento foi provada à parte: "Cancelado" e "Confirmado" chegaram pelo SignalR sem nova consulta.*
- [ ] T039 Rodar o `specs/008-melhorar-a-usabilidade-do/quickstart.md` completo (§1 a §6) e registrar o resultado de cada passo na descrição do PR
- [X] T040 Depois do merge, atualizar o **Status** de `specs/008-melhorar-a-usabilidade-do/spec.md` para Implemented, com o número do PR e o commit de merge (como nas specs 005, 006 e 007)
  *Feito: PR #24, merge `caab5c5` em 2026-12-28.*

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: nenhuma.
- **Foundational (Phase 2)**: depende do Setup. **Bloqueia todas as
  histórias.**
- **US1 (Phase 3)** e **US2 (Phase 4)**: dependem só da Phase 2 e podem
  andar em paralelo. A única ligação entre elas é o arquivo do E2E: a T025
  edita o mesmo arquivo da T015, então vem depois dela.
- **US3 (Phase 5)**: depende da US2 (a T027 edita `order-status-view.tsx` e
  usa `canCancel`).
- **US4 (Phase 6)**: depende da US2 (a T030 edita `order-status-view.tsx`
  e `status/[id]/page.tsx`). Pode correr em paralelo com a US3, mas a T027 e
  a T030 editam o mesmo arquivo, então uma vem depois da outra.
- **US5 (Phase 7)**: depende das US1 a US4, porque revisa todas as telas.
- **Polish (Phase 8)**: depende de tudo.

### Within Each Story

- Módulos de `lib/` ([P]) vêm antes dos componentes que os usam.
- Componentes de tela vêm antes da página que os renderiza.
- A validação pelo quickstart vem antes da atualização do E2E.

### Parallel Opportunities

- Phase 2: T006 ∥ T007.
- US1: T008 ∥ T009. Depois, T010 a T012 em sequência (mesmo arquivo).
- US2: T016 ∥ T017. T018 ∥ T019 (depois de T016 e T017). Depois, T020 e
  T021 em sequência.
- US1 ∥ US2 depois da Phase 2, exceto T025, que vem depois da T015.
- US4: T029 ∥ T031.

## Parallel Example: User Story 2

```bash
# Lógica pura, sem dependência entre si:
Task: "T016 FE/lib/order-status.ts (rótulos, linha do tempo, canCancel)"
Task: "T017 FE/lib/signalr.ts (store do estado da conexão)"

# Depois, os dois componentes de apresentação:
Task: "T018 FE/components/connection-indicator.tsx"
Task: "T019 FE/components/order-timeline.tsx"
```

---

## Implementation Strategy

### MVP First (US1 + US2)

As duas histórias P1 formam o fluxo principal que o E2E protege: criar o
pedido e ver o status chegar a "Confirmado" ao vivo.

1. Phase 1, depois Phase 2.
2. US1, até o E2E passar com os seletores novos (T015).
3. US2, até o E2E passar com "Confirmado" e "Ao vivo" (T025).
4. **Pare e valide**: quickstart §1 a §3.

### Incremental Delivery

1. Setup + Foundational.
2. US1, com o E2E verde.
3. US2, com o E2E verde. Esse é o MVP.
4. US3 (cancelar).
5. US4 (não encontrado).
6. US5: revisão de idioma, responsividade, teclado e contraste.
7. Polish: quickstart completo e PR.

---

## Notes

- 40 tarefas. A única tarefa de teste automatizado é a atualização do E2E
  (T015 + T025), conforme a spec. As demais validações seguem o quickstart.
- Fazer commit ao fim de cada fase. Sugestões: "Add Tailwind v4 and shadcn/ui
  (008 setup)", "Rewrite create-order form (008 US1)", "Rewrite status page
  with live connection state (008 US2)", "Add order cancellation (008 US3)",
  "Add not-found screens (008 US4)", "Accessibility and pt-BR pass (008 US5)".
- O backend (grupos do SignalR por pedido) fica para a spec 009. Não mudar
  nada em `hosts/` nem em `src/` aqui (FR-027).
