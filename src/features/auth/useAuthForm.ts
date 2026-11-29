import { useForm, type FieldValues, type Path, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import type { ZodType } from 'zod'
import { ApiError } from '@/api/client'
import { resetSession, type User } from '@/api/auth'

// Shared submit flow: validate, call the API, map server field errors back onto the form, then resume where the user was.
export function useAuthForm<T extends FieldValues>(schema: ZodType<T>, send: (v: T) => Promise<User>, redirect?: string) {
  const form = useForm<T>({ resolver: zodResolver(schema as never) as unknown as Resolver<T> })
  const qc = useQueryClient()
  const router = useRouter()
  const submit = form.handleSubmit(async (values: T) => {
    try {
      const user = await send(values)
      // A different user may have been signed in before: drop their private cache before showing this one's.
      resetSession(qc, user)
      router.history.push(redirect ?? '/')
    } catch (e) {
      if (!(e instanceof ApiError)) throw e
      const fields = Object.entries(e.fields ?? {})
      fields.forEach(([name, message]) => form.setError(name as Path<T>, { message }))
      if (!fields.length) form.setError('root', { message: e.status === null ? 'Sem conexão. Tente novamente.' : e.message })
    }
  })
  return { form, submit }
}
