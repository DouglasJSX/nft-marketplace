# Arquitetura

Para setup, cenários e comandos, veja o [README](README.md).

## Estrutura

| Pasta | Responsabilidade |
| --- | --- |
| `src/routes` | TanStack Router, file-based. Parâmetros de busca validados com zod; rotas privadas protegidas |
| `src/features/<domínio>` | Telas e componentes de cada fluxo (catálogo, detalhe, carrinho, checkout, auth, perfil, carteiras) |
| `src/api` | Cliente Axios (`client.ts`) e, por recurso, o contrato zod + query options. Os mesmos schemas validam o cliente e os mocks |
| `src/realtime` | Socket.IO: um socket por sessão e o tratamento dos eventos |
| `src/mocks` | Backend simulado (handlers MSW, `db`, fixtures, cenários, socket). Nada disso é importado por componentes ou hooks |
| `e2e` | Playwright |
| `lighthouse` | Script e relatórios da auditoria |

Dinheiro trafega como string decimal e é calculado com `big.js`; nunca `number`. Quantidades são inteiras.

## Contratos REST

Base `/api`, JSON. Erros: `{ "error": { "code", "message", "fields?" } }`. Status: 401 sessão inválida ou expirada, 404 inexistente (pedido de outro usuário também é 404), 409 conflito, 422 validação, 500 falha transitória.

| Recurso | Endpoints |
| --- | --- |
| Conta | `POST /auth/register`, `POST /auth/login`, `GET /auth/session`, `POST /auth/logout` |
| NFTs | `GET /nfts` (`q`, `category`, `network`, `minPrice`, `maxPrice`, `sort`, `tab`, `page`, `pageSize`; retorna `items`, `total`, `totalPages` e `facets`), `GET /nfts/featured`, `GET /nfts/:id` |
| Favoritos | `GET /favorites`, `PUT /favorites/:nftId`, `DELETE /favorites/:nftId` |
| Carrinho | `GET /cart`, `GET /cart/quote`, `POST /cart/items`, `PATCH /cart/items/:id`, `DELETE /cart/items/:id`, `PUT/DELETE /cart/coupon`, `POST /cart/merge` |
| Pedidos | `POST /orders` (exige `Idempotency-Key`), `GET /orders/:id` |
| Perfil | `PUT /profile`, `PUT /profile/password` |
| Carteiras | `GET /wallets`, `PUT /wallets/:slot` (principal/secundária), `POST /wallets/:slot/connect` |

A cotação (subtotal, desconto, taxa de rede, total e `issues` de estoque) vem do servidor e é a referência do checkout. Os tipos exatos estão nos schemas de `src/api/*.ts`.

### Pedidos e idempotência

- O cliente gera um UUID por tentativa e o guarda em `sessionStorage["gm:order-attempt"]` junto com o corpo. Reenviar o mesmo corpo (clique repetido, retry após timeout, refresh) reutiliza a chave; a chave é descartada ao receber uma resposta.
- Mesma chave + mesmo corpo devolve o mesmo pedido. Mesma chave + corpo diferente: 409 `idempotency_conflict`.
- O corpo inclui `expectedTotalEth`. Se a cotação atual difere, 409 `quote_changed` e o usuário confirma de novo. Estoque insuficiente: 409 `stock_conflict`. Já existe pedido pendente: 409 `order_pending`.
- O recibo é o snapshot salvo na criação; mudanças posteriores no catálogo não o alteram. Depois de confirmado, só os itens e quantidades comprados saem do carrinho.
- Estados: `pending` → `confirmed` | `declined` (terminais). O pendente liquida após 1,5 s (ou fica recusado no cenário `paymentDeclined`).

## Eventos (Socket.IO)

Envelope: `{ eventId, type, resource, version, userId, occurredAt, data }`.

| Evento | Efeito no cliente |
| --- | --- |
| `nft.updated` | Atualiza preço e estoque no catálogo e no detalhe (com guarda de versão) e relê o carrinho, com aviso acessível |
| `order.updated` | Atualiza o cache do pedido (confirmação ou recusa) |

Regras do cliente (`src/realtime/Realtime.tsx`): descarta `eventId` repetido, versão menor ou igual à última aplicada para o recurso, evento privado de outro usuário e envelope inválido. Um socket por sessão: login, logout ou troca de usuário fecha o anterior (liberando os listeners) e abre outro com o token.

### Reconciliação com REST

Ao reconectar, o cliente refaz as queries ativas. O estado do pedido não depende do socket: a página do pedido também faz polling a cada 15 s enquanto estiver `pending`, e o pedido é recuperável por refresh pela URL `/pedidos/:orderId`. Se a resposta da criação for perdida, "Recuperar pedido" reenvia com a mesma chave.

### Transporte e limitações no ambiente de mocks

- `socket.io-client` com `transports: ['websocket']`: o binding só intercepta WebSocket, sem long polling.
- O app só é importado depois do `worker.start()`, pois o engine.io-client captura `WebSocket` ao carregar o módulo.
- O MSW remove `/socket.io/` do caminho; por isso o `ws.link` usa a origem pura.
- O binding confirma o CONNECT sozinho e não envia ping. O mock lê o `auth` do pacote bruto `40{...}` e envia ping a cada 20 s.
- A autorização do socket acontece só no handshake (mock).
- Os mocks rodam no navegador: dados e eventos valem por origem (estado em `localStorage`), sem servidor compartilhado entre abas de máquinas diferentes.
- Fechar a conexão durante o handshake não gera erro no cliente, então o cliente usa `timeout: 3000` para tentar de novo.

## Sessão

- Token Bearer em `localStorage["gm:session"]`, validade de 1 h no mock. Senhas: SHA-256 com salt por usuário, nunca em claro.
- `GET /auth/session` na inicialização recupera a sessão após refresh.
- Um 401 em requisição feita **com** token limpa o token, limpa o cache privado e leva a `/login?redirect=...`, que retorna ao fluxo anterior depois do login. Credencial errada também é 401, mas sem token, e não dispara a limpeza. A leitura do carrinho no cabeçalho em páginas públicas encerra a sessão sem redirecionar.
- Logout e troca de usuário: `queryClient.clear()` e fechamento do socket.
- Mudar a senha revoga as outras sessões do usuário.

## Carrinho

- Visitante: carrinho no servidor mock sob o id `X-Cart-Id` (`localStorage["gm:cart-id"]`). Ao autenticar, `POST /cart/merge` junta os itens ao da conta. Sobrevive a refresh.
- Item = NFT + edição. Preço e estoque são lidos do catálogo na hora da requisição. `issues` marca item indisponível ou acima do estoque.

## Cache (TanStack Query)

Definido em `src/app.tsx`:

- `staleTime` 30 s; sem refetch ao focar a janela (evita skeleton piscando ao trocar de aba).
- Retry: uma tentativa após 300 ms para falha de rede/5xx; nunca em 4xx.
- Sessão: `staleTime: Infinity`, só muda por login, logout ou expiração.
- Chaves incluem os parâmetros da consulta, então respostas fora de ordem não sobrescrevem a consulta atual. Dados privados ficam fora das chaves públicas e são limpos na troca de sessão.
- Favoritos: atualização otimista no detalhe, com rollback se a escrita falhar (cenário `writeError`).
- Mutations invalidam as queries afetadas; eventos atualizam o cache já existente.

## Mocks

`db` em memória espelhado em `localStorage["gm:db:v1"]`; toda mutação passa por `commit()`, que persiste e emite o evento correspondente. Assim REST e eventos mostram o mesmo estado. Fixtures: 36 NFTs determinísticos (4 páginas de 9), com itens esgotados, categorias e redes variadas.

## Limitações e desvios

- **Regressão visual:** não há `toHaveScreenshot` nem baselines versionadas. As baselines devem ser geradas no container do Playwright (não no Windows), o que não foi feito.
- **Painel "Mock controls":** não há painel na interface; os cenários são selecionados por URL.
- **Lighthouse mobile:** Performance 87 (início) e 89 (detalhe), abaixo da meta de 90. O LCP de ~3,6 s vem da cadeia MSW → app → API → imagem; detalhes e justificativa em [lighthouse/README.md](lighthouse/README.md). Os mocks não foram desligados.
- **Acessibilidade:** zoom de 200% e contraste não são automatizados. O overflow horizontal foi testado só nas rotas públicas (390/768/1440).
- **Carteiras e perfil:** ficaram de fora ENS, apelido da carteira, código de indicação e avatar no cabeçalho (sem uso na spec). Avatar: PNG/JPG/WebP de até 200 KB, guardado como data URL.
- **Listas ordenadas por preço** não se reordenam com `nft.updated` até o próximo refetch.
- **Login com retorno:** o `?redirect=` devolve o usuário à tela anterior depois do login (desvio do Figma, que não desenha esse estado).
- **Links fora do escopo:** "Criadores", "Aprenda" e os itens do rodapé sem tela vão para `/em-breve`, que diz que a área não faz parte da demonstração. Onde há tela (perfil, carteiras, categorias do catálogo) o link é real. As redes sociais abrem a página inicial de cada rede em nova aba.
- **Banner da Início:** carrossel de 3 destaques cujos pontos são o seletor. Sem rotação automática (exigiria um controle de pausa); no mobile o banner é estático, como no frame do Figma.
- **Select:** o `Select` do shadcn (Radix) substitui o `<select>` nativo na ordenação, no pagamento e nas carteiras.
- **SEO:** título e descrição, canonical, Open Graph e Twitter Card (`public/og-image.png`, 1200×630), favicon (SVG, ICO e PNG), manifest, `robots.txt` e `sitemap.xml`. As URLs absolutas usam o domínio da Vercel; troque-as se o domínio mudar. Os títulos por tela ficam em `Layout.tsx`. É uma SPA: sem renderização no servidor, o crawler depende de executar JavaScript.

