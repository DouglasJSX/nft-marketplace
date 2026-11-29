import { useEffect, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { getHealth } from '@/api/health'
import { createSocket } from '@/realtime/socket'
import { Button } from '@/components/ui/button'

export const Route = createFileRoute('/')({ component: Smoke })

// shortcut: F0 smoke page proving REST + Socket.IO through MSW in the prod build; replaced by the home page in F1.
function Smoke() {
  const health = useQuery({ queryKey: ['health'], queryFn: ({ signal }) => getHealth(signal) })
  const [socketState, setSocketState] = useState('connecting')
  const [session, setSession] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const socket = createSocket('smoke-token')
    socket.on('connect', () => setSocketState('connected'))
    socket.on('disconnect', () => setSocketState('disconnected'))
    socket.on('session.ready', (data: { token: string | null }) => setSession(data.token))
    socket.connect()
    return () => {
      socket.removeAllListeners()
      socket.disconnect()
    }
  }, [attempt])

  return (
    <main className="mx-auto max-w-xl space-y-4 p-8">
      <h1 className="text-2xl text-text-primary">NFT Marketplace</h1>
      <dl className="space-y-2 rounded-lg border border-border bg-card p-4 text-sm">
        <div>
          <dt className="inline text-text-secondary">REST: </dt>
          <dd className="inline" data-testid="rest">
            {health.data?.status ?? (health.isError ? 'error' : 'loading')}
          </dd>
        </div>
        <div>
          <dt className="inline text-text-secondary">Socket: </dt>
          <dd className="inline" data-testid="socket">{socketState}</dd>
        </div>
        <div>
          <dt className="inline text-text-secondary">Handshake auth: </dt>
          <dd className="inline" data-testid="session">{session ?? '—'}</dd>
        </div>
      </dl>
      <Button onClick={() => setAttempt((n) => n + 1)}>Reconectar</Button>
    </main>
  )
}
