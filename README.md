# NFT Marketplace (Kurio)

Marketplace de NFTs em React + TypeScript. Backend, autenticação, carteiras, pagamentos e eventos em tempo real são **simulados na camada de rede com MSW**, inclusive o Socket.IO (`@mswjs/socket.io-binding`). O enunciado original está em [docs/SPEC.md](docs/SPEC.md). Decisões, contratos e limitações estão em [ARCHITECTURE.md](ARCHITECTURE.md).

- Aplicação: https://project-nft-marketplace.vercel.app/
- Repositório: https://github.com/DouglasJSX/nft-marketplace

## Setup

Requer Node 22+.

```bash
npm ci
npm run dev          # desenvolvimento com mocks (http://localhost:5173)
```

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Vite com MSW ativo |
| `npm run build` | `tsc -b` + build de produção (inclui o MSW: é o build de demonstração) |
| `npm run preview` | Serve o build em http://localhost:4173 |
| `npm run typecheck` | Verificação de tipos |
| `npm run lint` | ESLint |
| `npm run test:e2e` | Playwright (Chromium, desktop 1440 e mobile Pixel 7); builda e sobe o preview sozinho. Relatório HTML em `playwright-report/`, traces das falhas em `test-results/` |
| `npm run lighthouse` | 3 medições × 2 páginas × 2 perfis; relatórios e medianas em `lighthouse/reports/` ([lighthouse/README.md](lighthouse/README.md)) |

Na primeira execução do Playwright: `npx playwright install chromium`.

## Variáveis de ambiente

| Variável | Padrão | Efeito |
| --- | --- | --- |
| `VITE_MOCKS` | ligado | `VITE_MOCKS=false` não inicia o MSW. Não há outro backend, então a app não funciona sem mocks. |

Não há outras variáveis nem serviços externos.

## Credenciais fictícias

| E-mail | Senha |
| --- | --- |
| `demo@kurio.test` | `Demo1234!` |
| `colecionador@kurio.test` | `Colecao1234!` |

Outras contas são criadas em `/cadastro` (e-mail ou usuário repetido retorna 409). As duas contas acima permitem testar a troca de usuário.

Cupons: `KURIO10` (10%), `KURIO20` (expirado, retorna erro); qualquer outro código é inválido.

## Cenários e reset

Selecione pela URL. A escolha fica em `localStorage` e o parâmetro é removido da barra de endereço.

- `/?scenario=<nome>` ativa um cenário.
- `/?reset=1` volta ao cenário `default`.
- O estado dos mocks (usuários, carrinho, favoritos, carteiras, pedidos, catálogo) fica em `localStorage["gm:db:v1"]`. Para restaurá-lo por inteiro, limpe os dados do site (DevTools → Application → Clear site data) ou use uma janela anônima.

| Cenário | Efeito |
| --- | --- |
| `default` | Sucesso; consultas do catálogo com latência fixa de 120 ms |
| `empty` | Catálogo vazio |
| `slow` | Catálogo responde em 2,5 s (skeletons) |
| `outOfOrder` | Consultas ímpares respondem em 1,5 s e as pares em 100 ms: a mais nova chega antes |
| `error` | Catálogo responde 500 |
| `offline` | Falha de conexão no catálogo |
| `timeout` | Catálogo nunca responde |
| `writeError` | Leituras funcionam, toda escrita responde 500 (favoritos: atualização otimista e rollback) |
| `paymentDeclined` | Pedidos terminam recusados |
| `orderTimeout` | O pedido é criado, mas a resposta nunca chega; reenviar com a mesma chave de idempotência recupera o mesmo pedido |
| `walletRejected` | A carteira recusa a conexão |

Para se recuperar de `error`, `offline` ou `timeout`: troque para `/?scenario=default` e use "Tentar novamente".

Outros fluxos de falha (endpoints que existem só no service worker, sem servidor; o Playwright os chama por `fetch` na própria página):

- **Sessão expirada:** `fetch('/__mock/expire-session', {method:'POST'})` no console e depois navegue por uma rota privada.
- **Preço ou estoque mudando durante a compra:** `POST /__mock/emit` com `{"nftId":"nft-001","priceEth":"2.5"}` (ou `"available": {...}`) com o carrinho aberto.
- **Evento duplicado ou antigo:** `POST /__mock/emit` com `{"event": <evento cru>}` reenvia sem alterar dados.
- **Queda do socket:** `POST /__mock/disconnect` com `{"ms":5000}` derruba as conexões e recusa novas por 5 s.

## Testes

`npm run test:e2e` roda os fluxos em `e2e/` (catálogo, detalhe, auth, favoritos, carrinho, checkout, perfil, carteiras, tempo real, resiliência, acessibilidade), cada teste com estado isolado (`e2e/helpers.ts`). Tempo real passa pelo `socket.io-client` real e REST pelos handlers MSW.

Não há regressão visual com baselines ainda (ver "Limitações" em ARCHITECTURE.md).
