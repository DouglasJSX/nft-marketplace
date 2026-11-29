import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { logout, resetSession } from '@/api/auth'

// Sign-out drops every private cache entry; the realtime provider closes the socket when the session user goes away.
export function useSignOut() {
  const qc = useQueryClient()
  const router = useRouter()
  return async () => {
    await logout()
    resetSession(qc, null)
    await router.navigate({ to: '/' })
  }
}
