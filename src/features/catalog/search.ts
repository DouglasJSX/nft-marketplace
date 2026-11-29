import { z } from 'zod'
import { SORTS, TABS, type CatalogParams } from '@/api/nfts'

const text = z.preprocess((v) => (v == null || v === '' ? undefined : String(v)), z.string().optional())
// The router JSON-parses search values, so one value can arrive as a bare string and several as an array.
const list = z.preprocess((v) => (v == null ? undefined : Array.isArray(v) ? v.map(String) : [String(v)]), z.array(z.string()).optional())
const price = z.preprocess((v) => (v == null ? undefined : String(v)), z.string().regex(/^\d+(\.\d+)?$/).optional())

// Everything the catalog shows lives in the URL, so refresh and history navigation restore it.
// `.catch` makes hand-edited garbage fall back to "unset" instead of crashing the route.
export const catalogSearchSchema = z.object({
  q: text.catch(undefined),
  category: list.catch(undefined),
  network: list.catch(undefined),
  minPrice: price.catch(undefined),
  maxPrice: price.catch(undefined),
  tab: z.enum(TABS.map((t) => t.id) as [string, ...string[]]).optional().catch(undefined),
  sort: z.enum(SORTS.map((s) => s.id) as [string, ...string[]]).optional().catch(undefined),
  page: z.coerce.number().int().min(1).optional().catch(undefined),
})
export type CatalogSearch = z.infer<typeof catalogSearchSchema>

export const PAGE_SIZE = 9

// URL state -> API params. Same shape, plus the page size the layout is designed for.
export const toParams = (s: CatalogSearch): CatalogParams => ({
  ...(s as Omit<CatalogSearch, 'tab' | 'sort'>),
  tab: s.tab as CatalogParams['tab'],
  sort: s.sort as CatalogParams['sort'],
  pageSize: PAGE_SIZE,
})
