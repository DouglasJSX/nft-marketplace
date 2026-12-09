# NFT Marketplace (Kurio)

A React and TypeScript NFT marketplace prototype. Backend services, authentication, wallets, payments and real-time events are **simulated at the network layer using MSW**, including Socket.IO through `@mswjs/socket.io-binding`. The original challenge specification is in [docs/SPEC.md](docs/SPEC.md). Design decisions, contracts and limitations are in [ARCHITECTURE.md](ARCHITECTURE.md).

## Development context

This recruitment challenge was implemented primarily through AI-generated code using Claude and specialized AI skills (Ponytail and ECC). My direct contribution focused on repository setup and deployment. The stack and technical documentation describe the project, not independent mastery of every implementation detail.

- Application: https://project-nft-marketplace.vercel.app/
- Repository: https://github.com/DouglasJSX/nft-marketplace

## Setup

Requires Node.js 22 or newer.

```bash
npm ci
npm run dev          # development with mocks (http://localhost:5173)
```

| Command | Purpose |
| --- | --- |
| `npm run dev` | Vite with MSW enabled |
| `npm run build` | `tsc -b` and production build (includes MSW for the demo) |
| `npm run preview` | Serves the build at http://localhost:4173 |
| `npm run typecheck` | Type checking |
| `npm run lint` | ESLint |
| `npm run test:e2e` | Playwright (Chromium, desktop 1440 and mobile Pixel 7); builds and starts preview automatically. HTML report in `playwright-report/`, failure traces in `test-results/` |
| `npm run lighthouse` | 3 measurements × 2 pages × 2 profiles; reports and medians in `lighthouse/reports/` ([lighthouse/README.md](lighthouse/README.md)) |

Before the first Playwright run: `npx playwright install chromium`.

## Environment variables

| Variable | Default | Effect |
| --- | --- | --- |
| `VITE_MOCKS` | Enabled | `VITE_MOCKS=false` prevents MSW from starting. There is no alternative backend, so the application does not work without mocks. |

No other variables or external services are required.

## Fictional demo credentials

| Email | Password |
| --- | --- |
| `demo@kurio.test` | `Demo1234!` |
| `colecionador@kurio.test` | `Colecao1234!` |

Additional accounts can be created at `/cadastro` (duplicate email or username returns 409). These two accounts allow testing user switching.

Coupons: `KURIO10` (10%), `KURIO20` (expired, returns an error); any other code is invalid.

## Scenarios and reset

Select a scenario through the URL. The choice is stored in `localStorage` and the parameter is removed from the address bar.

- `/?scenario=<name>` activates a scenario.
- `/?reset=1` restores the `default` scenario.
- Mock state (users, cart, favorites, wallets, orders and catalog) is stored in `localStorage["gm:db:v1"]`. To reset it completely, clear site data (DevTools > Application > Clear site data) or use a private browsing window.

| Scenario | Effect |
| --- | --- |
| `default` | Success; catalog requests have a fixed 120 ms latency |
| `empty` | Empty catalog |
| `slow` | Catalog responds in 2.5 s (skeletons) |
| `outOfOrder` | Odd-numbered requests respond in 1.5 s and even-numbered requests in 100 ms: the newer response arrives first |
| `error` | Catalog returns 500 |
| `offline` | Catalog connection failure |
| `timeout` | Catalog never responds |
| `writeError` | Reads work; all writes return 500 (favorites use optimistic updates and rollback) |
| `paymentDeclined` | Orders end in a declined state |
| `orderTimeout` | Order is created but the response never arrives; retrying with the same idempotency key recovers the same order |
| `walletRejected` | Wallet rejects the connection |

To recover from `error`, `offline` or `timeout`, switch to `/?scenario=default` and select "Tentar novamente" (Try again).

Other failure flows (endpoints exist only in the service worker, without a server; Playwright calls them through `fetch` on the page):

- **Expired session:** run `fetch('/__mock/expire-session', {method:'POST'})` in the console and navigate to a private route.
- **Price or inventory changing during checkout:** send `POST /__mock/emit` with `{"nftId":"nft-001","priceEth":"2.5"}` (or `"available": {...}`) while the cart is open.
- **Duplicate or old event:** `POST /__mock/emit` with `{"event": <raw event>}` resends without changing data.
- **Socket disconnection:** `POST /__mock/disconnect` with `{"ms":5000}` drops connections and rejects new connections for 5 seconds.

## Tests

`npm run test:e2e` runs the flows in `e2e/` (catalog, detail, auth, favorites, cart, checkout, profile, wallets, real time, resilience and accessibility), each with isolated state (`e2e/helpers.ts`). Real-time communication uses the actual `socket.io-client` and REST requests use MSW handlers.

Visual regression baselines are not yet implemented (see limitations in ARCHITECTURE.md).
