# Quickstart: Validar a usabilidade do frontend

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

Rode a partir da raiz do repositório, na branch
`008-melhorar-a-usabilidade-do`, depois da implementação. Cada passo indica
o requisito ou critério que ele comprova.

## Pré-requisitos

- .NET 11 SDK, Docker em execução e Node.js 24.
- `cd order-system-frontend && npm ci && cd ..`
- Subir tudo com `dotnet run --project hosts/OrderSystem.AppHost` e abrir o
  frontend pela URL que o painel do Aspire mostrar. O painel também serve
  para **parar e iniciar** os recursos `api` e `notifications` nos
  passos abaixo.

Os valores do simulador de pagamento usados nos passos:

| Total | Resultado |
|---|---|
| até US$ 100 | aprovado na hora |
| de US$ 100 a US$ 1.000 | falha e depois é aprovado (há nova tentativa) |
| acima de US$ 1.000 | falha sempre |

## 1. Checagens automáticas (FR-025, FR-026, SC-005, SC-009)

```bash
cd order-system-frontend && npm run lint && npm run build && cd ..
dotnet test tests/OrderSystem.EndToEndTests
grep -rn 'style={{' order-system-frontend/app order-system-frontend/components   # esperado: nada
```

Esperado:

- lint e build sem erros;
- E2E 1/1 passando (US$ 500 chega a "Confirmado" com "Ao vivo");
- nenhum estilo inline sobrando.

## 2. Criar pedido (US1)

1. **Labels (FR-001, SC-001)**: abra `/`. Todo campo (Nome do produto,
   Quantidade, Preço unitário) tem label visível. Preencha um campo: o label
   continua visível.
2. **Cliente de teste (FR-002)**: aparece "Cliente de teste" com 8
   caracteres e o botão "Gerar outro cliente". Clique nele: o código muda. O
   código não pode ser editado.
3. **Valores (FR-003)**: com 2 itens (2 × 10,50 e 1 × 0,1, depois 1 × 0,2),
   cada subtotal e o total se atualizam ao digitar. O formato é
   `US$ 21,00`, `US$ 0,30` etc., e o total é igual à soma dos subtotais
   exibidos.
4. **Validação (FR-004, FR-005, SC-003)**: deixe o nome vazio (ou só com
   espaços), a quantidade em 0 e o preço em 0, e clique em "Criar pedido".
   - Nada é enviado: confira na aba Rede do navegador.
   - Cada campo mostra sua mensagem em português logo abaixo.
   - O foco vai para o primeiro campo inválido.

   Corrija um campo: a mensagem dele some na hora.
5. **Remover item**: com 2 itens, remova um, e o total é recalculado. Com
   1 item, o botão de remover está desabilitado.
6. **Erro da API (FR-006, SC-004)**: no painel do Aspire, **pare `api`**,
   preencha um pedido válido e envie.
   - Aparece uma mensagem amigável em português, sem código HTTP.
   - Cliente, itens, quantidades e preços continuam preenchidos.

   **Inicie `api`** de novo e envie: o pedido é criado.
7. **Envio em andamento (FR-007)**: ao enviar, o botão fica desabilitado
   com "Criando pedido…". Um duplo clique gera um único `POST /orders`
   (aba Rede).

## 3. Status em tempo real (US2)

1. **Rótulos e linha do tempo (FR-008, FR-009)**: crie um pedido de
   **US$ 500**. A tela de status mostra "Pagamento pendente" e/ou "Falha no
   pagamento" e chega a **"Confirmado"** sem recarregar. A linha do tempo
   marca as etapas como concluída, atual e próxima por texto e ícone. A
   falha aparece em destaque de alerta, com a nota de nova tentativa.
2. **Falha permanente**: crie um pedido de **US$ 1.500**. Ele aparece em
   "Falha no pagamento" em destaque, com a nota de nova tentativa. Depois
   de cerca de 10 s, a saga tenta de novo (`RetryDelayMilliseconds` = 4 s),
   a nova tentativa também é recusada, e o próprio sistema cancela o
   pedido: a tela passa sozinha para **"Cancelado"**.

   > **Janela curta**: um pedido de US$ 1.500 só pode ser cancelado nesses
   > ~10 s. Para os passos que precisam dele cancelável (§3.4 e §4), abra
   > a tela de status uma vez antes (o modo dev compila a página na
   > primeira visita) e aja logo depois de criar o pedido.
3. **Indicador de conexão (FR-010)**: com uma tela de status aberta e
   "Ao vivo" visível:
   - **pare `notifications`**: o indicador vira "Reconectando…";
   - **inicie de novo**: o indicador volta a "Ao vivo";
   - **pare e espere cerca de 1 minuto** (fim das novas tentativas
     automáticas): o indicador vira "Offline", com o aviso para recarregar.
4. **Nova consulta ao reconectar (FR-011, SC-006)**: abra o status de um
   pedido de US$ 1.500, **pare `notifications`** e, com o indicador em
   "Reconectando…", cancele o pedido por outra aba ou com
   `curl -X POST <url-da-api>/orders/<id>/cancel`. Se a janela de ~10 s
   passar, não tem problema: o cancelamento automático do sistema é a
   mudança que a tela perde. **Inicie
   `notifications`**: em até 5 s depois de voltar a "Ao vivo", a
   primeira aba mostra "Cancelado", mesmo tendo perdido o evento.
5. **Isolamento (FR-013)**: com dois pedidos abertos em duas abas, a mudança
   de um não altera a outra aba.
6. **Leitor de tela (FR-012)**: com NVDA ou VoiceOver ligado, a mudança de
   status é anunciada.

## 4. Cancelar (US3)

1. **Visibilidade (FR-014, SC-007)**: o botão "Cancelar pedido" aparece nos
   pedidos em Criado, Pagamento pendente ou Falha no pagamento (US$ 1.500
   serve). Ele não aparece em Confirmado (US$ 50) nem em Cancelado.
2. **Confirmação (FR-015)**: clique no botão. A confirmação abre com o
   foco dentro dela.
   - "Voltar" ou Esc fecha sem cancelar, e o foco volta ao botão.
   - "Sim, cancelar pedido" muda o status para "Cancelado", e o botão some.
3. **Conflito 409 (FR-016)**:
   - **Pare `notifications`** e abra o mesmo pedido de US$ 1.500 em
     duas abas. As duas mostram o botão e não recebem eventos.
   - Cancele na aba A (ou espere ~10 s pelo cancelamento automático).
   - Na aba B, cancele também: aparece a mensagem amigável de que o pedido
     não pode mais ser cancelado, a tela mostra "Cancelado" (consultado de
     novo), e o botão some.
4. **Outros erros (FR-017)**: **pare `api`** e tente cancelar. Aparece uma
   mensagem amigável, o status continua o mesmo, e dá para tentar de novo
   depois de iniciar `api`.

## 5. Não encontrado (US4)

1. **Id inexistente (FR-018)**: abra
   `/status/00000000-0000-0000-0000-000000000000`. A tela "Pedido não
   encontrado" tem o link "Criar novo pedido" e não mostra o indicador de
   conexão.
2. **Id inválido**: abra `/status/abc`. A mesma tela aparece, e a aba Rede
   não mostra nenhuma consulta à API nem conexão ao hub.
3. **Rota desconhecida (FR-019)**: abra `/qualquer-coisa`. Aparece a página
   de não encontrado em português, com link para criar pedido.

## 6. Português, responsividade, teclado, contraste (US5)

1. **Idioma (FR-020, SC-002)**: percorra todas as telas e estados acima.
   Nenhum texto em inglês. No DevTools, `document.documentElement.lang` é
   `"pt-BR"`.
2. **360 px (FR-021)**: no modo dispositivo do DevTools, a 360 px, as telas
   de criar pedido (com 3 itens), status e não encontrado não têm rolagem
   horizontal, e os itens ficam empilhados.
3. **Teclado (FR-022)**: use só Tab, Shift+Tab, Enter, Espaço e Esc para
   criar um pedido, abrir o status e cancelar. Todo controle é alcançável,
   e o foco é sempre visível.
4. **Contraste e cor (FR-023, FR-024)**: rode o Lighthouse (Acessibilidade)
   ou a extensão axe DevTools nas telas de criar pedido, status (um pedido
   em cada destaque) e não encontrado, **nos modos claro e escuro** do
   sistema. Não deve haver violação de contraste nem campo sem nome
   acessível. Status, erros e conexão têm texto ou ícone, e não só cor.
