# Auditoria Lighthouse

`npm run lighthouse` — builda, sobe `vite preview` (cenário padrão dos mocks, MSW ativo, imagens/fontes reais), roda 3 medições por página × perfil (Chrome do Playwright, Lighthouse 13.6, headless) e grava HTML/JSON em `lighthouse/reports/` com `summary.md`/`summary.json` (medianas + ambiente).

Páginas: início (`/`) e detalhe (`/nfts/nft-001`). Perfis: mobile (padrão: Moto G, 4G lento simulado, CPU 4×) e desktop (preset oficial).

## Medianas (3 medições)

| Página | Perfil | Perf | A11y | BP | SEO | LCP (ms) | CLS | TBT (ms) |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| início | mobile | 87 | 100 | 96 | 92 | 3670 | 0,009 | 181 |
| detalhe | mobile | 89 | 100 | 96 | 92 | 3581 | 0,000 | 120 |
| início | desktop | 99 | 99 | 96 | 92 | 885 | 0,002 | 0 |
| detalhe | desktop | 99 | 100 | 96 | 92 | 869 | 0,000 | 0 |

Ambiente: Windows 11 (10.0.26300), Ryzen 5 3600XT 12 threads, 16 GB, Node 22.22, HeadlessChrome 159, localhost (sem rede real). Detalhes em `reports/summary.json`.

## Abaixo da meta: Performance mobile (87 e 89, meta ≥ 90)

Causa: **LCP ≈ 3,6 s**, que é a imagem do NFT. FCP é 0,8 s; o atraso vem da cadeia de boot, imposta pelo uso de MSW como backend:
`html → main.js → worker.start() (chunk do MSW, ~470 kB / 174 kB gz) → import do app → chunk da rota → GET /api (mock) → imagem`.
O app só pode ser importado depois do `worker.start()` (o engine.io-client captura `WebSocket` ao carregar o módulo, ver PLAN, risco 1), então a imagem não é descobrível no HTML: "resource load delay" 270–490 ms e "element render delay" 290–800 ms sob CPU 4×. No desktop o mesmo caminho dá LCP < 0,9 s e nota 99. Os mocks não foram desligados nem simplificados.

Corrigido na fatia: CLS 0,127 no detalhe desktop (esqueleto menor que o conteúdo empurrava o rodapé; agora tem altura mínima) e preload da fonte Roboto Mono no `index.html` gerado (plugin em `vite.config.ts`).

Não feito (custo/benefício): carregar o chunk do app em paralelo ao MSW sem avaliá-lo; reduziria o LCP mobile, mas exige hack de preload de chunks dinâmicos.
