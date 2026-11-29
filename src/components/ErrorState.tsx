import { Button } from '@/components/ui/button'

export function ErrorState({
  title = 'Algo deu errado',
  message,
  onRetry,
  retrying,
}: {
  title?: string
  message: string
  onRetry?: () => void
  retrying?: boolean
}) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-lg border border-border bg-card p-8 text-center">
      <p className="text-lg font-bold text-text-primary">{title}</p>
      <p className="text-sm text-text-secondary">{message}</p>
      {onRetry && (
        <Button onClick={onRetry} disabled={retrying}>
          {retrying ? 'Tentando…' : 'Tentar novamente'}
        </Button>
      )}
    </div>
  )
}
