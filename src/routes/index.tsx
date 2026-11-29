import { createFileRoute } from '@tanstack/react-router'
import { CatalogPage } from '@/features/catalog/CatalogPage'
import { catalogSearchSchema } from '@/features/catalog/search'

export const Route = createFileRoute('/')({
  validateSearch: (raw) => catalogSearchSchema.parse(raw),
  component: CatalogPage,
})
