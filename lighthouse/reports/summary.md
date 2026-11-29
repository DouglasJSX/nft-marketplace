# Lighthouse medians (3 runs each)

| Page | Profile | Perf | A11y | BP | SEO | LCP (ms) | CLS | TBT (ms) |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| home | mobile | 87 | 100 | 96 | 92 | 3670 | 0.009 | 181 |
| detail | mobile | 89 | 100 | 96 | 92 | 3581 | 0.000 | 120 |
| home | desktop | 99 | 99 | 96 | 92 | 885 | 0.002 | 0 |
| detail | desktop | 99 | 100 | 96 | 92 | 869 | 0.000 | 0 |

```json
{
  "lighthouse": "13.6.0",
  "node": "v22.22.2",
  "chrome": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/159.0.0.0 Safari/537.36",
  "os": "win32 10.0.26300 x64",
  "cpu": "AMD Ryzen 5 3600XT 6-Core Processor             x12",
  "ramGB": 16,
  "runsPerCombo": 3,
  "url": "http://localhost:4173",
  "throttling": "Lighthouse defaults: mobile = simulated slow 4G + 4x CPU; desktop preset = simulated 10 Mbps, no CPU slowdown"
}
```
