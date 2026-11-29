// Audits home + detail on the optimized build (vite preview) with the default mock scenario.
// 3 runs per page/profile; writes HTML/JSON reports and a median summary to lighthouse/reports.
import { spawn } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { arch, cpus, platform, release, totalmem } from 'node:os'
import { chromium } from '@playwright/test'
import { launch } from 'chrome-launcher'
import lighthouse from 'lighthouse'
import desktopConfig from 'lighthouse/core/config/desktop-config.js'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const RUNS = 3
const PORT = 4173
const BASE = `http://localhost:${PORT}`
const PAGES = { home: '/', detail: '/nfts/nft-001' }
const PROFILES = { mobile: undefined, desktop: desktopConfig }
const CATEGORIES = ['performance', 'accessibility', 'best-practices', 'seo']
const OUT = new URL('./reports/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')

const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]
const run = (cmd) => new Promise((res, rej) => spawn(cmd, { shell: true, stdio: 'inherit' }).on('exit', (c) => (c ? rej(new Error(cmd)) : res())))

rmSync(OUT, { recursive: true, force: true })
mkdirSync(OUT, { recursive: true })
await run('npm run build')
const server = spawn('npm run preview -- --strictPort', { shell: true, stdio: 'ignore' })
await new Promise((r) => setTimeout(r, 4000))

const chromePath = chromium.executablePath()
const rows = []
try {
  for (const [profile, config] of Object.entries(PROFILES)) {
    for (const [page, path] of Object.entries(PAGES)) {
      const runs = []
      for (let i = 1; i <= RUNS; i++) {
        const chrome = await launch({ chromePath, chromeFlags: ['--headless=new', '--no-sandbox'] })
        try {
          const { lhr, report } = await lighthouse(
            BASE + path,
            { port: chrome.port, output: ['html', 'json'], logLevel: 'error' },
            config,
          )
          const name = `${page}-${profile}-${i}`
          writeFileSync(`${OUT}${name}.html`, report[0])
          writeFileSync(`${OUT}${name}.json`, report[1])
          const a = lhr.audits
          runs.push({
            ...Object.fromEntries(CATEGORIES.map((c) => [c, Math.round(lhr.categories[c].score * 100)])),
            lcp: a['largest-contentful-paint'].numericValue,
            cls: a['cumulative-layout-shift'].numericValue,
            tbt: a['total-blocking-time'].numericValue,
            versions: { lighthouse: lhr.lighthouseVersion, chrome: lhr.environment.hostUserAgent },
          })
        } finally {
          await chrome.kill()
        }
      }
      const m = (k) => median(runs.map((r) => r[k]))
      rows.push({ page, profile, runs: runs.length, ...Object.fromEntries([...CATEGORIES, 'lcp', 'cls', 'tbt'].map((k) => [k, m(k)])), ua: runs[0].versions.chrome })
      console.log(page, profile, rows.at(-1))
    }
  }
} finally {
  server.kill()
  await run(`taskkill /pid ${server.pid} /T /F`).catch(() => {})
}

const env = {
  lighthouse: require('lighthouse/package.json').version,
  node: process.version,
  chrome: rows[0]?.ua,
  os: `${platform()} ${release()} ${arch()}`,
  cpu: `${cpus()[0].model} x${cpus().length}`,
  ramGB: Math.round(totalmem() / 2 ** 30),
  runsPerCombo: RUNS,
  url: BASE,
  throttling: 'Lighthouse defaults: mobile = simulated slow 4G + 4x CPU; desktop preset = simulated 10 Mbps, no CPU slowdown',
}
const f = (n) => Math.round(n)
const table = [
  '| Page | Profile | Perf | A11y | BP | SEO | LCP (ms) | CLS | TBT (ms) |',
  '| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
  ...rows.map((r) => `| ${r.page} | ${r.profile} | ${r.performance} | ${r.accessibility} | ${r['best-practices']} | ${r.seo} | ${f(r.lcp)} | ${r.cls.toFixed(3)} | ${f(r.tbt)} |`),
].join('\n')
writeFileSync(`${OUT}summary.json`, JSON.stringify({ env, medians: rows.map(({ ua, ...r }) => r) }, null, 2))
writeFileSync(`${OUT}summary.md`, `# Lighthouse medians (${RUNS} runs each)\n\n${table}\n\n\`\`\`json\n${JSON.stringify(env, null, 2)}\n\`\`\`\n`)
console.log(table)
