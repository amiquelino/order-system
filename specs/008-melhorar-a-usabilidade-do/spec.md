# Feature Specification: Usabilidade do frontend de pedidos

**Feature Branch**: `008-melhorar-a-usabilidade-do`

**Created**: 2026-12-22

**Status**: Implemented, merge no PR #24 (`caab5c5`, 2026-12-28); CI do `main` verde depois do merge (run 52406776469) e de novo depois do semver 7.8.6 (#23, `ea50080`, run 52411307496). 39/40 tarefas concluídas. Em aberto: T039 (o quickstart completo depende de dois passos manuais: ouvir a mudança de status com um leitor de tela, no §3 passo 6, e cancelar com a `api` parada no dashboard, no §4 passo 4; todo o resto foi validado com Playwright contra o AppHost e está registrado nas tarefas).

**Input**: User description: "Melhorar a usabilidade do order-system-frontend
(telas de criar pedido e de status em tempo real): labels, cliente de teste,
subtotais e total, validação no cliente, erros amigáveis, rótulos de status em
português com linha do tempo, indicador de conexão, cancelamento com
confirmação, tela de 404, Tailwind CSS v4 + shadcn/ui, pt-BR, acessibilidade,
dark mode e teste ponta a ponta atualizado"

## Situação atual (2026-12-22)

O frontend tem duas telas, ambas com estilos inline e textos em inglês:

- **Criar pedido** (`/`):
  - Os campos de item só têm placeholder ("Product name", "Quantity",
    "Unit price"), sem label.
  - O Customer ID é um GUID completo e editável.
  - Não há subtotal nem total, e a moeda (USD, fixa no envio) não aparece.
  - A validação é só a nativa do navegador, e o preço aceita 0.
  - Um erro da API aparece como "Request failed with status 500".
- **Status** (`/status/{id}`):
  - Mostra o nome cru do enum ("PaymentPending").
  - Não diz se a conexão em tempo real está ativa.
  - Não permite cancelar.
  - Um pedido inexistente vira o texto "Request failed with status 404".

O que o backend expõe hoje, e que esta feature **não muda**:

| Operação | Resposta |
|---|---|
| Criar pedido | 201 com o id do pedido |
| Consultar pedido | 200 com **apenas** o id e o status. Sem itens, valores ou datas. 404 se não existe |
| Cancelar pedido | 204 se cancelou, 404 se não existe, 409 se o estado não permite |
| Tempo real | Evento "status mudou" (id do pedido + novo status), enviado hoje a **todos** os clientes conectados |

Regras do domínio que a interface precisa respeitar:

- **Cancelar** é permitido em *Criado*, *Pagamento pendente* e *Falha no
  pagamento*, e proibido em *Confirmado* e *Cancelado*.
- **Falha no pagamento nem sempre é final.** O pagamento pode ser tentado de
  novo e voltar para *Pagamento pendente*. No simulador, pedidos de até
  US$ 100 são aprovados na hora; de US$ 100 a US$ 1.000 falham na primeira
  tentativa e são aprovados na segunda; acima de US$ 1.000 falham sempre.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Criar um pedido sem erros e entendendo o que está sendo enviado (Priority: P1)

Como pessoa testando o sistema, quero preencher um pedido com campos
identificados, ver quanto cada item e o pedido inteiro custam, e ser avisada
de um erro no campo exato antes de enviar. Assim crio pedidos corretos de
primeira e sei qual cenário de pagamento estou testando (o valor total decide
se o pagamento é aprovado, aprovado depois de nova tentativa ou recusado).

**Why this priority**: É a porta de entrada de todo o fluxo. Hoje é a tela
mais confusa (GUID editável, campos sem label, preço 0 aceito, total
invisível), e sem um pedido criado nenhuma outra história acontece.

**Independent Test**: Abrir a tela de criar pedido, preencher dois itens,
conferir os subtotais e o total, provocar cada erro de validação e enviar
um pedido válido. O pedido é criado e a tela de status abre.

**Acceptance Scenarios**:

1. **Given** a tela de criar pedido, **When** ela abre, **Then** todo campo
   tem um label visível que continua visível depois de preenchido, e nenhuma
   informação necessária está só no placeholder.
2. **Given** a tela de criar pedido, **When** ela abre, **Then** aparece um
   identificador curto do cliente de teste (não um GUID editável) com um
   botão para gerar outro; **When** a pessoa clica no botão, **Then** o
   identificador muda, e o próximo pedido é criado para o novo cliente.
3. **Given** itens com quantidade e preço preenchidos, **When** qualquer
   valor muda, **Then** o subtotal de cada item (quantidade × preço) e o total
   do pedido se atualizam na hora, formatados no padrão brasileiro e com a
   moeda visível (ex.: "US$ 1.234,50").
4. **Given** um item sem nome, com quantidade menor que 1 ou não inteira, ou
   com preço menor ou igual a 0, **When** a pessoa tenta enviar, **Then** o
   pedido não é enviado, cada campo inválido mostra sua mensagem em
   português logo abaixo dele, e o foco vai para o primeiro campo inválido.
5. **Given** um campo marcado como inválido, **When** a pessoa corrige o
   valor, **Then** a mensagem daquele campo some sem precisar reenviar.
6. **Given** um pedido válido, **When** a API responde com erro ou não
   responde, **Then** aparece uma mensagem amigável em português (sem código
   HTTP nem texto técnico), e tudo o que foi digitado (cliente, itens,
   quantidades, preços) continua preenchido para tentar de novo.
7. **Given** um pedido válido sendo enviado, **When** a requisição está em
   andamento, **Then** o botão de envio fica desabilitado e indica que está
   processando, para impedir envios duplicados.
8. **Given** um pedido com mais de um item, **When** a pessoa remove um item,
   **Then** o item sai da lista e o total é recalculado. Não é possível
   remover o último item.

---

### User Story 2 - Acompanhar o pedido em tempo real e saber se a informação está atualizada (Priority: P1)

Como pessoa testando o sistema, quero ver em que etapa o pedido está, em
português e numa linha do tempo, e saber se a tela está recebendo
atualizações ao vivo. Assim confio no que vejo e percebo na hora uma falha
ou um cancelamento.

**Why this priority**: É a segunda metade do fluxo principal e o que o
projeto existe para demonstrar (eventos em tempo real). Hoje, um status como
"PaymentPending" e a falta de indicação de conexão fazem uma tela parada
parecer uma tela ao vivo.

**Independent Test**: Criar um pedido de US$ 500 (falha na primeira
tentativa e é aprovado na segunda) e acompanhar a tela de status: a linha do
tempo avança até *Confirmado* sem recarregar, e o indicador mostra "Ao vivo".
Derrubar e restaurar a conexão e ver o indicador mudar.

**Acceptance Scenarios**:

1. **Given** um pedido em qualquer status, **When** a tela de status abre,
   **Then** o status aparece com o rótulo em português: Criado, Pagamento
   pendente, Falha no pagamento, Confirmado ou Cancelado. O nome do enum
   nunca aparece para o usuário.
2. **Given** um pedido em andamento, **When** a tela abre, **Then** uma linha
   do tempo mostra as etapas Criado → Pagamento pendente → Confirmado,
   distinguindo as etapas concluídas, a atual e as futuras, por texto ou
   ícone além da cor.
3. **Given** um pedido em *Falha no pagamento*, **When** a tela mostra o
   status, **Then** a falha aparece em destaque de alerta, com texto dizendo
   que o pagamento pode ser tentado de novo automaticamente. **When** o
   pagamento é tentado de novo, **Then** a linha do tempo volta a
   *Pagamento pendente* e segue normalmente.
4. **Given** um pedido *Cancelado*, **When** a tela mostra o status, **Then**
   o cancelamento aparece em destaque, como estado final, e as etapas
   seguintes deixam de aparecer como próximas.
5. **Given** a tela de status aberta, **When** o status do pedido muda,
   **Then** a tela se atualiza sozinha, sem recarregar, e a mudança é
   anunciada para leitores de tela.
6. **Given** a tela de status, **When** a conexão em tempo real está ativa,
   **Then** o indicador mostra "Ao vivo". **When** ela cai e o cliente tenta
   reconectar, **Then** mostra "Reconectando…". **When** ela se fecha de vez,
   **Then** mostra "Offline", explica que o status pode estar desatualizado e
   orienta a recarregar a página.
7. **Given** a conexão caiu e voltou, **When** volta a "Ao vivo", **Then** a
   tela busca de novo o status atual do pedido, para não ficar presa num
   status anterior por ter perdido um evento durante a queda.
8. **Given** o status de um pedido diferente muda, **When** o evento chega,
   **Then** a tela deste pedido não se altera.

---

### User Story 3 - Cancelar um pedido quando ainda for possível (Priority: P2)

Como pessoa testando o sistema, quero cancelar um pedido direto pela tela
de status, com uma confirmação para não cancelar por engano. Quero também
entender o motivo quando o cancelamento não é mais possível.

**Why this priority**: É uma capacidade que o backend já tem e a interface
ainda não oferece. Depende da tela de status (US2) para existir, por isso
vem depois.

**Independent Test**: Criar um pedido de mais de US$ 1.000 (o pagamento
falha sempre), cancelar pela tela de status com confirmação e ver o status
virar *Cancelado*. Abrir um pedido *Confirmado* e não ver o botão.

**Acceptance Scenarios**:

1. **Given** um pedido em *Criado*, *Pagamento pendente* ou *Falha no
   pagamento*, **When** a tela de status mostra o pedido, **Then** o botão
   "Cancelar pedido" está visível. **Given** um pedido *Confirmado* ou
   *Cancelado*, **Then** o botão não aparece.
2. **Given** o botão visível, **When** a pessoa clica nele, **Then** uma
   confirmação pergunta se ela quer mesmo cancelar, avisando que a ação não
   pode ser desfeita, com uma opção para voltar sem cancelar. **When** ela
   escolhe voltar (ou fecha a confirmação com Esc), **Then** nada acontece.
3. **Given** a confirmação aceita, **When** o cancelamento dá certo, **Then**
   o status passa a *Cancelado*, a linha do tempo mostra o cancelamento e o
   botão some.
4. **Given** o pedido mudou de estado (por exemplo, foi confirmado) entre a
   tela abrir e o clique em cancelar, **When** o backend recusa o
   cancelamento por conflito, **Then** aparece uma mensagem amigável dizendo
   que o pedido não pode mais ser cancelado, a tela mostra o status atual
   buscado de novo, e o botão some se o novo status não permitir cancelar.
5. **Given** o cancelamento em andamento, **When** a requisição ainda não
   terminou, **Then** a ação fica desabilitada e indica processamento, para
   não cancelar duas vezes.
6. **Given** o cancelamento falhou por um motivo que não é conflito (erro do
   servidor, falta de rede), **When** a falha acontece, **Then** aparece uma
   mensagem amigável, o status continua o mesmo e a pessoa pode tentar de novo.

---

### User Story 4 - Ser orientada quando o pedido não existe (Priority: P2)

Como pessoa que abriu um link de pedido inválido ou antigo, quero uma tela
dizendo claramente que o pedido não foi encontrado, com um caminho para
criar um novo, em vez de uma mensagem técnica.

**Why this priority**: É simples e evita um beco sem saída, mas só acontece
fora do fluxo principal.

**Independent Test**: Abrir `/status/` com um id inexistente e com um texto
que não é id. As duas mostram a tela de pedido não encontrado com um link
que leva à criação de pedido.

**Acceptance Scenarios**:

1. **Given** um id de pedido que não existe, **When** a tela de status abre,
   **Then** aparece uma tela própria de "Pedido não encontrado" com um link
   "Criar novo pedido", e nenhum código ou mensagem técnica.
2. **Given** um endereço de status com um valor que nem é um id válido,
   **When** a tela abre, **Then** aparece a mesma tela de "Pedido não
   encontrado".
3. **Given** a tela de pedido não encontrado, **When** ela aparece, **Then**
   a tela não fica tentando conexão em tempo real nem mostra o indicador de
   conexão.
4. **Given** um endereço que não corresponde a nenhuma tela do frontend,
   **When** ele é aberto, **Then** aparece uma página de "não encontrado" em
   português com link para criar pedido.

---

### User Story 5 - Usar o sistema em português, em qualquer tela e só pelo teclado (Priority: P3)

Como qualquer pessoa usando o frontend, num celular ou num computador, com
mouse ou só com teclado, no modo claro ou escuro, quero uma interface toda
em português, legível e navegável.

**Why this priority**: Vale para todas as telas, e boa parte dela é atendida
fazendo as outras histórias com cuidado. Fica como história própria para que
os critérios sejam verificados de forma explícita, e não por acaso.

**Independent Test**: Percorrer as duas telas a 360 px de largura e em tela
cheia, nos modos claro e escuro, usando só o teclado. Todo texto está em
português, o foco é sempre visível e não há rolagem horizontal.

**Acceptance Scenarios**:

1. **Given** qualquer tela, **When** ela é exibida, **Then** todo texto
   visível (títulos, labels, botões, mensagens, status, confirmações,
   indicadores) está em português, e o documento declara o idioma
   português do Brasil.
2. **Given** uma tela de 360 px de largura, **When** qualquer tela é
   exibida, **Then** não há rolagem horizontal, os itens do pedido se
   reorganizam para caber, e os controles têm área de toque confortável.
3. **Given** navegação só pelo teclado, **When** a pessoa avança com Tab por
   qualquer tela, **Then** todo controle interativo é alcançável numa ordem
   lógica, e o elemento com foco tem um indicador claramente visível. A
   confirmação de cancelamento mantém o foco dentro dela enquanto está
   aberta e devolve o foco ao botão que a abriu quando fecha.
4. **Given** os modos claro e escuro do sistema operacional, **When** a
   interface é exibida em cada um, **Then** ela segue o modo do sistema, e
   todo texto e indicador atende ao contraste mínimo WCAG 2.1 AA (4,5:1
   para texto normal, 3:1 para texto grande e elementos gráficos).
5. **Given** status, erros e o indicador de conexão, **When** são exibidos,
   **Then** nenhum depende só da cor: cada um tem texto ou ícone com
   significado acessível.

---

### Edge Cases

- **O pedido muda de status entre a tela abrir e o clique em cancelar**: o
  backend responde com conflito. A tela trata como na US3, cenário 4.
- **Um evento de status chega antes da primeira consulta terminar**: o
  status vindo do evento não pode ser sobrescrito por uma resposta de
  consulta mais antiga.
- **A conexão em tempo real nunca chega a conectar** (serviço de
  notificações fora do ar): a tela mostra o status da consulta normalmente e
  o indicador mostra "Offline". A falha de conexão não aparece como erro do
  pedido.
- **Valores grandes ou com muitas casas decimais**: quantidade só aceita
  inteiros. O preço é arredondado e exibido com 2 casas, e os subtotais
  usam o mesmo arredondamento que é exibido, para que a soma visível bata com
  o total.
- **Nome do produto só com espaços**: conta como vazio.
- **Duplo clique em enviar ou em confirmar o cancelamento**: só uma
  requisição é feita (US1, cenário 7; US3, cenário 5).
- **Erro de validação da API** (o backend recusa algo que o cliente
  aceitou): mensagem amigável geral e dados mantidos, como na US1,
  cenário 6.
- **A pessoa volta para a tela de criar pedido pelo navegador depois de
  criar**: a tela abre limpa para um novo pedido, sem reenviar o anterior.

## Requirements *(mandatory)*

### Functional Requirements

**Criar pedido**

- **FR-001**: Todo campo do formulário MUST ter um label visível e
  associado ao campo. O placeholder, se existir, MUST ser só um exemplo.
- **FR-002**: A tela MUST mostrar um identificador curto e legível do
  cliente de teste e MUST oferecer uma ação para gerar outro. A pessoa
  MUST NOT editar o identificador à mão.
- **FR-003**: A tela MUST mostrar o subtotal de cada item (quantidade ×
  preço unitário) e o total do pedido, atualizados a cada alteração,
  formatados em pt-BR com a moeda visível.
- **FR-004**: Antes de enviar, o frontend MUST validar que cada item tem
  nome não vazio, quantidade inteira maior ou igual a 1, e preço unitário
  maior que 0. Cada erro MUST aparecer junto ao campo, em português,
  associado a ele para tecnologias assistivas.
- **FR-005**: Um pedido com qualquer campo inválido MUST NOT ser enviado.
- **FR-006**: Qualquer falha ao criar o pedido (erro da API ou falta de
  resposta) MUST mostrar uma mensagem amigável em português, sem detalhes
  técnicos, e MUST preservar todos os dados digitados.
- **FR-007**: Enquanto o envio está em andamento, a ação de enviar MUST
  ficar desabilitada e indicar processamento.

**Status**

- **FR-008**: Cada status do pedido MUST aparecer com seu rótulo em
  português: Created → Criado, PaymentPending → Pagamento pendente,
  PaymentFailed → Falha no pagamento, Confirmed → Confirmado,
  Cancelled → Cancelado.
- **FR-009**: A tela MUST mostrar uma linha do tempo com as etapas Criado →
  Pagamento pendente → Confirmado. Falha no pagamento e Cancelado MUST
  aparecer em destaque visual e textual. Falha no pagamento MUST indicar que
  pode haver nova tentativa, e Cancelado MUST aparecer como estado final.
- **FR-010**: A tela MUST mostrar o estado da conexão em tempo real em
  três estados: Ao vivo, Reconectando…, Offline. MUST refletir o início, a
  perda, a reconexão e o encerramento da conexão.
- **FR-011**: Ao reconectar, a tela MUST buscar de novo o status atual do
  pedido.
- **FR-012**: Mudanças de status MUST ser anunciadas a leitores de tela.
- **FR-013**: Eventos de outros pedidos MUST NOT alterar a tela.

**Cancelar**

- **FR-014**: A ação de cancelar MUST estar visível só quando o status
  permite cancelar (Criado, Pagamento pendente, Falha no pagamento).
- **FR-015**: Cancelar MUST pedir confirmação explícita, com opção de
  desistir.
- **FR-016**: Quando o backend recusa o cancelamento por conflito, a tela
  MUST mostrar uma mensagem amigável, buscar de novo o status e atualizar a
  visibilidade da ação.
- **FR-017**: Outras falhas de cancelamento MUST mostrar uma mensagem
  amigável e manter o status como está.

**Não encontrado**

- **FR-018**: Um pedido inexistente, ou um id inválido no endereço, MUST
  mostrar uma tela própria de "Pedido não encontrado" com link para criar
  novo pedido, sem tentar conexão em tempo real.
- **FR-019**: Endereços desconhecidos do frontend MUST mostrar uma página de
  "não encontrado" em português com link para criar pedido.

**Geral**

- **FR-020**: Todo texto da interface MUST estar em português, e o
  documento MUST declarar o idioma pt-BR.
- **FR-021**: As telas MUST funcionar a partir de 360 px de largura sem
  rolagem horizontal.
- **FR-022**: Todo controle MUST ser alcançável por teclado, com foco
  visível. A confirmação de cancelamento MUST prender e devolver o foco.
- **FR-023**: A interface MUST seguir o modo claro/escuro do sistema e
  atender ao contraste WCAG 2.1 AA nos dois modos.
- **FR-024**: Nenhuma informação (status, erro, conexão) MUST depender só
  da cor.
- **FR-025**: Os estilos inline atuais MUST ser substituídos pelo sistema
  de estilos e componentes definido nas Restrições.
- **FR-026**: O teste ponta a ponta existente MUST ser atualizado para o novo
  fluxo: criar um pedido pelos labels em português e ver o status chegar a
  "Confirmado" pela tela em tempo real.
- **FR-027**: Esta feature MUST NOT mudar o contrato da API nem o
  comportamento do backend.

### Restrições (definidas pelo pedido)

O pedido fixa as escolhas abaixo. O plano as segue e não as reavalia:

- Estilos com **Tailwind CSS v4**.
- Componentes **shadcn/ui**: Form, Input, Button, Card, Badge e AlertDialog.
- O frontend continua em **Next.js 16, React 19 e TypeScript**.

### Key Entities

- **Rascunho de pedido** (só no cliente): o cliente de teste (id completo,
  enviado à API, e a forma curta, exibida), a lista de itens (nome,
  quantidade, preço unitário), os subtotais e o total, que são derivados e
  nunca digitados, e os erros por campo. Existe só enquanto a tela está
  aberta.
- **Visão do status** (só no cliente): o status atual, o rótulo e a etapa da
  linha do tempo derivados dele, se é possível cancelar (também derivado do
  status), e o estado da conexão (Ao vivo, Reconectando, Offline).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% dos campos do formulário têm label visível associado.
  Uma verificação automática de acessibilidade das duas telas não encontra
  campo sem nome acessível.
- **SC-002**: 0 textos em inglês visíveis nas telas: Criar pedido, Status
  (em cada um dos 5 status), confirmação de cancelamento, Pedido não
  encontrado, não encontrado genérico e todas as mensagens de erro e de
  conexão.
- **SC-003**: Cada uma das 3 regras de validação, com o campo errado,
  impede o envio e mostra a mensagem junto ao campo certo.
- **SC-004**: Numa falha simulada da API, 100% dos dados digitados
  continuam na tela.
- **SC-005**: Um pedido de US$ 500 chega a "Confirmado" na tela de status
  sem recarregar, com o indicador em "Ao vivo", e o teste ponta a ponta
  atualizado passa em CI.
- **SC-006**: Depois de uma queda e reconexão da conexão em tempo real, a
  tela mostra o status atual em até 5 segundos depois de voltar a
  "Ao vivo".
- **SC-007**: A ação de cancelar aparece nos 3 status que permitem e em
  nenhum dos 2 que não permitem. O caso de conflito termina com o status
  atualizado e sem a ação.
- **SC-008**: As duas telas e a de não encontrado podem ser usadas por
  completo só com teclado, a 360 px de largura e em tela cheia, nos modos
  claro e escuro, sem rolagem horizontal e com contraste AA medido.
- **SC-009**: Todos os jobs de CI existentes continuam verdes, incluindo os
  testes de backend e a verificação de lint e build do frontend.

## Assumptions

- **A moeda continua USD.** O frontend já envia USD, e o simulador de
  pagamento decide pelo valor. A tela exibe o valor no formato brasileiro
  com o prefixo "US$" (ex.: "US$ 500,00"). Trocar para BRL mudaria os dados
  enviados ao backend e está fora do escopo.
- **O identificador curto do cliente** é derivado do id completo, que
  continua sendo o enviado à API (por exemplo, os 8 primeiros caracteres).
  Um novo cliente de teste é gerado a cada vez que a tela de criar pedido
  abre e pelo botão. Guardá-lo entre visitas não foi pedido.
- **A tela de status mostra só o que a API devolve**: id e status. Itens,
  valores e horários das etapas não aparecem, porque a API não os retorna, e
  mudar a API está fora do escopo (FR-027). A linha do tempo mostra as
  etapas, não horários.
- **O "Offline" não reconecta sozinho além da reconexão automática atual**:
  quando a conexão se fecha de vez, a tela orienta a recarregar a página. Um
  botão de "reconectar" não foi pedido.
- **Dark mode "mantido" significa seguir o modo do sistema**, como hoje. Um
  seletor manual de tema não faz parte da feature.
- **Testes**: só o teste ponta a ponta existente é atualizado, como pedido,
  e continua cobrindo o fluxo principal (Constituição, Princípio III: E2E só
  para o fluxo principal). Validação, cancelamento, conflito, 404 e conexão
  são verificados pelo guia de validação manual do plano (quickstart). O
  frontend não tem uma camada de testes de componentes hoje, e criá-la não
  foi pedido. O plano registra essa decisão e o risco que ela traz.

## Fora do escopo

- **Grupos do SignalR por pedido no NotificationService** (o hub passa a
  enviar só para quem acompanha o pedido, e o cliente entra no grupo e volta
  a entrar depois de reconectar). O pedido define isso como **PR separado
  de backend**. Fica para uma spec própria (009), e a mudança no cliente
  para entrar no grupo vai junto com ela. Até lá, esta feature continua
  filtrando os eventos pelo id do pedido no cliente (FR-013).
- Mudanças no contrato da API, como devolver itens, valores ou histórico de
  status na consulta do pedido.
- Autenticação ou clientes reais. O "cliente de teste" continua sendo um id
  gerado.
- Os alertas pendentes do Dependabot (minimatch), tratados à parte.
