import { createFileRoute, Link } from '@tanstack/react-router'

// Destination of links to areas outside this demo (editorial, support, creators...): an honest page instead of a dead link or a fake success.
export const Route = createFileRoute('/em-breve')({
  validateSearch: (s: Record<string, unknown>): { pagina?: string } => ({ pagina: typeof s.pagina === 'string' ? s.pagina.slice(0, 60) : undefined }),
  component: ComingSoon,
})

function ComingSoon() {
  const { pagina } = Route.useSearch()
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-4 px-6 py-24 text-center">
      <h1 className="text-2xl font-bold text-text-primary">{pagina ?? 'Esta página'} em breve</h1>
      <p className="text-sm leading-6 text-text-secondary">Esta área ainda não está disponível. Ela não faz parte desta demonstração da Kurio.</p>
      <Link to="/" className="flex h-10 items-center justify-center rounded-md bg-primary px-6 font-bold text-ink">
        Voltar ao início
      </Link>
    </div>
  )
}
