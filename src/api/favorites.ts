import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { z } from 'zod'
import { sessionQuery } from './auth'
import { api, getToken } from './client'

const favoritesSchema = z.object({ ids: z.array(z.string()) })

// Private cache entry (not in PUBLIC_KEYS), so logout or a user switch drops it.
export const favoritesQuery = queryOptions({
  queryKey: ['favorites'],
  queryFn: async ({ signal }) => favoritesSchema.parse((await api.get('/favorites', { signal })).data).ids,
})

// Optimistic toggle: the heart flips at once, a failed write restores the previous list and reports the error.
export function useFavorite(nftId: string) {
  const qc = useQueryClient()
  const router = useRouter()
  const { data: user } = useQuery(sessionQuery)
  const { data: ids } = useQuery({ ...favoritesQuery, enabled: Boolean(user) })
  const isFavorite = Boolean(ids?.includes(nftId))

  const mutation = useMutation({
    scope: { id: 'favorites' }, // writes run one after another, so fast clicks cannot reorder
    mutationFn: async (on: boolean) => {
      await (on ? api.put(`/favorites/${nftId}`) : api.delete(`/favorites/${nftId}`))
    },
    onMutate: async (on) => {
      await qc.cancelQueries({ queryKey: favoritesQuery.queryKey })
      const previous = qc.getQueryData<string[]>(favoritesQuery.queryKey)
      qc.setQueryData<string[]>(favoritesQuery.queryKey, (old = []) => (on ? [...old.filter((i) => i !== nftId), nftId] : old.filter((i) => i !== nftId)))
      return { previous }
    },
    // After a 401 the session reset already dropped this private cache: restoring would resurrect the old user's list.
    onError: (_e, _on, ctx) => {
      if (getToken()) qc.setQueryData(favoritesQuery.queryKey, ctx?.previous)
    },
    // Reconcile with the server only when the last queued write finishes.
    onSettled: () => {
      if (qc.isMutating({ predicate: (m) => m.options.scope?.id === 'favorites' }) <= 1)
        return qc.invalidateQueries({ queryKey: favoritesQuery.queryKey })
    },
  })

  const toggle = () => {
    // Favorites need an account: send the visitor to log in and bring them back here.
    if (!getToken()) return void router.navigate({ to: '/login', search: { redirect: router.state.location.href } })
    mutation.reset()
    mutation.mutate(!isFavorite)
  }
  return { isFavorite, toggle, failed: mutation.isError }
}
