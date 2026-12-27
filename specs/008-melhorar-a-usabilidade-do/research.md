# Research: Usabilidade do frontend de pedidos

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Date**: 2026-12-22

## Fontes verificadas

- **Documentação do Next.js 16.4.5 que vem no pacote**
  (`node_modules/next/dist/docs`, conforme `order-system-frontend/AGENTS.md`).
  Tópicos lidos: CSS/Tailwind (`01-getting-started/11-css.md`), `not-found.js`
  e `notFound()`.
- **Registro do shadcn/ui** (estilo `new-york-v4`), consultado em
  2026-12-22. Dependências de cada componente:

  | Componente | Dependências npm | Componentes do registro |
  |---|---|---|
  | form | radix-ui, react-hook-form, zod, @hookform/resolvers | button, label |
  | input, card | — | — |
  | button, badge, label | radix-ui | — |
  | alert-dialog | radix-ui | button |
  | alert | — | — |

- **Versões atuais no npm** (2026-12-22): tailwindcss / @tailwindcss/postcss
  4.3.5, shadcn (CLI) 4.24.1, react-hook-form 7.94.0, zod 4.6.7,
  @hookform/resolvers 7.0.26, radix-ui 1.9.1, lucide-react 1.95.0,
  tw-animate-css 1.5.0, tailwind-merge 3.7.3, clsx 2.1.1,
  class-variance-authority 0.7.1.
- **Formatação de moeda conferida no Node 26**:
  `Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'USD' })` gera
  `US$ 1.234,50` e `US$ 500,00`. O espaço depois de "US$" é **não
  separável** (U+00A0).
- **Código atual**: as regras de cancelamento vêm de `Order.Cancel()` e as de
  nova tentativa de pagamento de `BeginPaymentProcessing()` e
  `SimulatedPaymentGateway`. As respostas da API estão em
  `hosts/OrderSystem.Api/Program.cs`, e o teste E2E em
  `tests/OrderSystem.EndToEndTests/CreateOrderE2ETests.cs`.

## Decisões

### Decisão 1: Tailwind v4 pelo plugin PostCSS, e shadcn/ui iniciado com o CLI

- **Decisão**:
  - Instalar `tailwindcss` e `@tailwindcss/postcss` como dependências de
    desenvolvimento.
  - Criar `postcss.config.mjs` com o plugin e trocar `app/globals.css` por
    `@import "tailwindcss";`, como manda a documentação do Next 16.
  - Rodar `npx shadcn@latest init` (estilo new-york, cor base neutral), que
    cria `components.json`, `lib/utils.ts` (`cn`) e os tokens de tema em
    `globals.css`.
  - Adicionar com `npx shadcn@latest add` exatamente os componentes do
    pedido: form, input, button, card, badge, alert-dialog. Mais label, que
    o form exige, e alert (Decisão 9).
- **Justificativa**: É o caminho documentado pelos dois projetos. O
  shadcn/ui copia os componentes para o repositório (`components/ui/`), e
  não vira uma biblioteca de runtime. Os arquivos gerados entram no lint do
  CI como código do projeto.
- **Alternativas consideradas**: Escrever os componentes à mão no estilo
  shadcn: mais trabalho, e o pedido fixa o shadcn/ui. Tailwind v3 com
  `tailwind.config.js`: o pedido fixa a v4.

- **Adendo (implementação, T002–T003, 2026-12-27)**: O CLI 4.24 do shadcn
  não segue mais o fluxo descrito acima.
  - **Biblioteca e preset**: o `init` pede uma biblioteca de componentes
    (`--base`) e um preset. O padrão, `base-nova`, usa Base UI, não Radix, e
    carrega a fonte Geist por `next/font`. Foi usado
    `init -t next -b radix -p vega`, que gera o estilo `radix-vega` com
    Radix, lucide e cor base neutral.
  - **`cn` em vez de clsx + tailwind-merge**: o `cn` vem do pacote npm
    `cn`, publicado pelo próprio shadcn (`shadcn-ui/cn`), no lugar de clsx +
    tailwind-merge.
  - **Font Inter descartada**: o preset também adicionou a Inter por
    `next/font/google` no `layout.tsx`. Isso foi descartado (Decisão 13), e
    `--font-sans` passou a usar a pilha de fontes do sistema.
  - **Dependências movidas**: `shadcn` (usado só pelo
    `@import "shadcn/tailwind.css"`) e `tw-animate-css` ficaram em
    devDependencies, porque são usados só no build do CSS.
  - **`Form` foi substituído por `Field`**: no `radix-vega`, o item `form` do
    registro está vazio. Ver o adendo da Decisão 3.

### Decisão 2: O dark mode segue o sistema, por media query, sem next-themes

- **Decisão**: Em `globals.css`, definir
  `@custom-variant dark (@media (prefers-color-scheme: dark));` em vez da
  variante por classe `.dark` que o shadcn usa por padrão. Os tokens escuros
  do tema ficam dentro de `@media (prefers-color-scheme: dark)`. Não adicionar
  `next-themes` nem seletor de tema.
- **Justificativa**: A spec define que "mantido" é seguir o sistema, como
  hoje. Uma variante por media query mantém isso sem JavaScript e sem o
  piscar de tema na carga. `next-themes` só faria sentido com um seletor
  manual, que está fora do escopo (Princípio IV).
- **Alternativas consideradas**: `next-themes` com `defaultTheme="system"`,
  que acrescenta uma dependência e um provider sem ganho aqui.

### Decisão 3: Formulário com o Form do shadcn (react-hook-form + zod) e `useFieldArray`

- **Decisão**:
  - Um schema zod (`lib/order-form-schema.ts`) define, por item:
    - `productName`: texto sem espaços nas pontas, não vazio;
    - `quantity`: inteiro, ≥ 1;
    - `unitPrice`: número > 0.
  - As mensagens ficam em português no próprio schema.
  - `useForm` com `zodResolver`, `mode: "onSubmit"`,
    `reValidateMode: "onChange"` e `shouldFocusError: true`. Os itens usam
    `useFieldArray`.
  - Cada campo usa `FormField`, `FormItem`, `FormLabel`, `FormControl` e
    `FormMessage`. O `FormMessage` liga a mensagem ao campo por
    `aria-describedby` e marca `aria-invalid`.
- **Justificativa**:
  - O pedido nomeia o Form do shadcn, e o registro mostra que ele é
    react-hook-form + zod.
  - Os modos escolhidos dão exatamente o que a US1 pede:
    - nada é validado antes da primeira tentativa de envio;
    - depois dela, o erro some assim que o campo é corrigido (cenário 5);
    - o foco vai para o primeiro campo inválido (cenário 4).
  - A conversão dos campos numéricos fica no schema, e não espalhada nos
    `onChange`.
- **Alternativas consideradas**: Validação à mão com `useState`, como hoje:
  teria de reimplementar a associação acessível das mensagens e o foco no
  primeiro erro, e o pedido fixa o Form. A validação nativa do navegador
  (`required`, `min`): mostra mensagens no idioma do navegador e fora do
  layout, e não atende ao FR-004.

- **Adendo (implementação, 2026-12-27, decidido pela pessoa usuária)**: O
  componente `Form` não existe mais nos estilos atuais do shadcn. No
  `radix-vega`, `form` é um item vazio, e o estilo oferece os componentes
  `Field`:
  - `Field`, `FieldLabel`, `FieldError`, `FieldDescription`;
  - `FieldGroup`, `FieldSet`, `FieldLegend`.

  Eles são usados com react-hook-form (`Controller`) e zod, que agora são
  instalados à parte. O `Form` só existe no estilo legado `new-york-v4`, e a
  pessoa usuária escolheu `Field` + react-hook-form.

  O comportamento planejado não muda: o mesmo schema zod e os mesmos modos
  (`onSubmit` e depois `onChange`, com foco no primeiro erro). O que muda
  é que a associação acessível passa a ser feita explicitamente em cada
  campo:
  - `id` no input e `htmlFor` no `FieldLabel`;
  - `aria-invalid` e `aria-describedby` apontando para o `FieldError`.

  Antes, o `FormControl` fazia isso.

### Decisão 4: Dinheiro calculado em centavos e formatado com `Intl`

- **Decisão**: `lib/money.ts` reúne três funções:
  - `toCents(price)`: arredonda para 2 casas e converte para inteiro.
  - `subtotalCents(qty, price) = qty × toCents(price)`.
  - `formatUsd(cents)`: usa o `Intl.NumberFormat` acima.

  O total é a soma dos subtotais em centavos. O preço enviado à API é o
  arredondado (`toCents / 100`).
- **Justificativa**: Somar números de ponto flutuante faz a soma exibida
  diferir do total (por exemplo, 0,1 + 0,2). Fazer as contas em centavos
  inteiros garante o caso de borda da spec ("a soma visível bata com o
  total"), e o valor enviado é o mesmo que foi mostrado.
- **Alternativas consideradas**: `toFixed` em cada exibição: mostra valores
  certos e soma errado. Uma biblioteca de decimais: exagero para somar
  centavos.
- **Observação para os testes**: O espaço depois de "US$" é U+00A0. Um teste
  que confira valores tem de normalizar esse espaço ou usar expressão
  regular. O teste E2E desta feature não confere valores (Decisão 11).

### Decisão 5: O cliente de teste é gerado depois de montar a tela, e só a forma curta aparece

- **Decisão**:
  - Gerar o `customerId` (`crypto.randomUUID()`) num efeito depois que o
    componente monta, e não no estado inicial. Enquanto isso, o campo mostra
    um texto de carregamento e o envio fica desabilitado.
  - Exibir "Cliente de teste" com os 8 primeiros caracteres em maiúsculas
    (ex.: `3F2A9C1D`), num elemento só de leitura, e um botão
    "Gerar outro cliente". O id completo é o que vai para a API.
- **Justificativa**: A tela é pré-renderizada no servidor. Gerar o UUID no
  estado inicial produz um valor no servidor e outro no navegador, ou seja, um
  erro de hidratação. É por isso que o layout atual usa
  `suppressHydrationWarning`. Gerar depois de montar evita o problema na
  origem. A forma curta atende ao FR-002 sem esconder qual cliente vai no
  pedido.
- **Alternativas consideradas**: Desligar o SSR da página
  (`dynamic(..., { ssr: false })`): pior para a primeira pintura e para o teste
  E2E, que espera o formulário hidratar. Guardar o cliente em
  `sessionStorage`: não foi pedido (Assumptions da spec).

### Decisão 6: "Pedido não encontrado" fica dentro da página de status, e `app/not-found.tsx` cobre URLs desconhecidas

- **Decisão**:
  - A página de status valida o formato do id (GUID) **antes** de qualquer
    chamada. Se não for um GUID, mostra `<OrderNotFound />` direto, sem
    buscar nem conectar.
  - Se a consulta da API responde 404, mostra o mesmo componente e não
    conecta ao hub.
  - Um `app/not-found.tsx` em português (link "Criar novo pedido") atende
    URLs que não correspondem a nenhuma rota (FR-019).
- **Justificativa**: Segundo a documentação do Next 16, `notFound()` funciona
  em Server Components, Server Functions e Route Handlers, e a consulta do
  pedido hoje acontece no navegador. Passar a buscar no servidor criaria um
  caminho novo (servidor do Next → API) que nunca foi exercitado, com
  endereço e CORS diferentes, só para trocar a origem da tela de 404. Validar
  o GUID antes poupa uma requisição que daria 404 de qualquer jeito, já que
  a rota da API exige um GUID.
- **Alternativas consideradas**: Transformar a página de status em Server
  Component e chamar `notFound()`. Fica rejeitado pelos motivos acima, e
  porque a parte em tempo real teria de continuar num componente cliente.

### Decisão 7: O estado da conexão vem de um pequeno store no módulo do SignalR

- **Decisão**:
  - Em `lib/signalr.ts`, ao criar a conexão (que continua única), registrar
    **uma vez** os callbacks `onreconnecting`, `onreconnected` e `onclose`,
    que atualizam uma variável de estado do módulo e avisam os inscritos.
  - Expor `subscribeConnectionState`, `getConnectionState` e o hook
    `useHubConnectionState()` (via `useSyncExternalStore`).
  - Os estados são `connecting`, `connected`, `reconnecting` e
    `disconnected`.
  - Na tela:
    - `connected` mostra "Ao vivo";
    - `connecting` mostra "Conectando…" e `reconnecting` mostra
      "Reconectando…", ambos com o **mesmo** visual de estado
      intermediário;
    - `disconnected` mostra "Offline".
  - Os inscritos também recebem um aviso de "reconectou", que a tela de
    status usa para buscar o status de novo (FR-011).
- **Justificativa**:
  - O `HubConnection` não tem como remover callbacks de `onreconnecting`,
    `onreconnected` e `onclose`. Registrá-los num efeito do componente
    acumularia um callback a cada vez que a tela monta.
  - O store tem poucas linhas e existe por causa dessa limitação real da
    API, e não por generalidade (Princípio IV).
  - A conexão é compartilhada entre telas, e o estado dela também.
  - O texto "Conectando…" na primeira conexão é uma leitura da spec: o FR-010
    define três estados visuais, mas "Reconectando" seria falso antes da
    primeira conexão. Por isso, o mesmo estado visual tem dois textos.
- **Alternativas consideradas**: Criar uma conexão por tela e fechá-la ao
  sair: reconecta a cada navegação e muda o comportamento que o teste E2E
  protege. Consultar `connection.state` em intervalos: atrasa os avisos e
  gasta CPU sem motivo.

### Decisão 8: Uma consulta antiga não sobrescreve um evento mais novo

- **Decisão**: A tela de status guarda um contador de versão. Cada evento
  de status do pedido incrementa o contador. Cada consulta (a inicial, depois
  de reconectar ou depois de um 409) anota a versão quando começa, e só
  aplica o resultado se nenhum evento chegou desde então.
- **Justificativa**: Atende ao caso de borda "um evento chega antes da
  primeira consulta terminar", que fica mais provável com as consultas novas
  depois de reconectar e depois de um 409. É uma regra local, sem
  infraestrutura.
- **Alternativas consideradas**: Ordenar pelo horário do evento: o evento
  não traz horário, e mudar isso mudaria o contrato do backend, o que o
  FR-027 proíbe.

### Decisão 9: Erros amigáveis vêm de um mapeamento, e o Alert do shadcn os exibe

- **Decisão**:
  - `lib/orders-api.ts` envolve as três chamadas e devolve resultados com
    tipo em vez de lançar exceções:
    - `createOrder` → `ok | error`;
    - `getOrderStatus` → `ok | notFound | error`;
    - `cancelOrder` → `ok | notFound | conflict | error`.
  - Cada componente traduz o resultado numa mensagem em português.
  - As mensagens de erro e o aviso de "Offline" usam o componente `alert`
    do shadcn com `role="alert"`, e cada uma leva ícone e texto
    (FR-024).
- **Justificativa**: Centraliza o "o que é conflito, o que é 404" num lugar
  só, fácil de conferir. O `alert` não está na lista do pedido, mas é o
  componente do próprio shadcn para essa finalidade. Ele é um arquivo
  pequeno, sem dependência nova, e evita estilizar à mão um bloco de erro.
- **Alternativas consideradas**: `sonner` (toasts): traz `next-themes` como
  dependência, e uma mensagem passageira é pior para um erro de envio que
  precisa ficar visível enquanto a pessoa corrige.

### Decisão 10: Linha do tempo como lista ordenada, com status anunciado por região viva

- **Decisão**:
  - `lib/order-status.ts` mapeia cada status para seu rótulo, uma variante
    visual e as etapas da linha do tempo, com estado `done`, `current`,
    `upcoming`, `failed` ou `cancelled` (tabela em
    [data-model.md](./data-model.md)).
  - A linha do tempo é um `<ol>`. Cada etapa tem ícone e um texto escondido
    visualmente ("concluída", "atual", "próxima"). A etapa atual leva
    `aria-current="step"`.
  - O rótulo do status fica num `Badge` dentro de uma região
    `aria-live="polite"`.
- **Justificativa**: Uma lista ordenada é a estrutura semântica de uma
  sequência de etapas. Texto e ícone atendem ao FR-024 sem depender da cor.
  A região viva atende ao FR-012.
- **Alternativas consideradas**: Um componente de "stepper" de terceiros:
  não existe no shadcn, e para cinco estados não compensa a dependência.

### Decisão 11: O teste E2E passa a usar labels e papéis em português

- **Decisão**: Em `CreateOrderE2ETests.cs`:
  - **Seletores**: trocar os seletores por placeholder por
    `GetByLabel("Nome do produto")`, `GetByLabel("Quantidade")` e
    `GetByLabel("Preço unitário (US$)")`, e o clique por
    `GetByRole(Button, "Criar pedido")`.
  - **Asserções**: trocar a asserção do parágrafo "Status:" por esperar o
    texto "Confirmado" na região de status, e acrescentar a espera por
    "Ao vivo" no indicador de conexão.
  - **O que fica igual**:
    - a espera pela hidratação do `<form>`;
    - o pedido de US$ 500, que obriga a atualização em tempo real;
    - a asserção de que o console registrou "WebSocket connected".
- **Justificativa**: Localizar por label também prova que os campos estão
  associados aos labels (parte do FR-001/SC-001), sem dependência nova. A
  asserção de "Ao vivo" cobre a interface do FR-010, e a de console continua
  pegando um NotificationService fora do ar. O valor de US$ 500 continua
  sendo o que força a falha e a nova tentativa.
- **Alternativas consideradas**: Acrescentar `Deque.AxeCore.Playwright` ao
  teste para o SC-001: seria um pacote NuGet novo, passando pela auditoria
  da spec 005. A checagem automática de acessibilidade fica no quickstart
  (Lighthouse/axe no navegador). Testar cancelamento e 404 no E2E também:
  a spec e a Constituição (Princípio III) deixam o E2E só para o fluxo
  principal.

### Decisão 12: Nenhuma camada de testes de componentes nesta feature (exceção registrada)

- **Decisão**: Não adicionar Vitest, Testing Library ou similar. Para que
  testes possam ser acrescentados depois sem refatorar, toda a lógica que
  pode quebrar sozinha fica em módulos puros, sem React:
  - `lib/money.ts`;
  - `lib/order-status.ts`: rótulos, linha do tempo, `canCancel`;
  - `lib/order-form-schema.ts`;
  - `lib/orders-api.ts`: o mapeamento de respostas.
- **Justificativa**: A spec registra que só o E2E foi pedido. O frontend não
  tem camada de testes hoje, e criá-la é uma decisão maior que merece pedido
  próprio. O risco (lógica de validação, cancelamento e mapeamento de
  status coberta só pelo quickstart manual) vai para o Complexity Tracking
  do plano.
- **Alternativas consideradas**: Adicionar Vitest com testes para
  `lib/*`: barato e útil. Fica como a primeira recomendação de
  acompanhamento, se a pessoa quiser.

### Decisão 13: Idioma, fonte e layout

- **Decisão**:
  - `<html lang="pt-BR">`, e o título da aba em português.
  - Manter a pilha de fontes do sistema, sem `next/font`.
  - O cabeçalho vira um link "Novo pedido".
  - O conteúdo fica num container com largura máxima e margens de 16 px no
    celular.
  - Os itens do pedido ficam empilhados abaixo de `sm` e em grade a partir
    dele.
  - Áreas de toque de pelo menos 44 px de altura (`h-11` nos controles
    principais).
  - O foco visível vem do `focus-visible:ring` dos componentes do shadcn.
  - Remover o `suppressHydrationWarning` do `<body>`, que deixa de ser
    necessário com a Decisão 5.
- **Justificativa**: Atende ao FR-020 até o FR-023 com o que o Tailwind e o
  shadcn já oferecem. `next/font` baixaria fontes externas sem que alguém
  tenha pedido.
- **Alternativas consideradas**: Manter `suppressHydrationWarning`:
  esconderia qualquer erro de hidratação futuro.
