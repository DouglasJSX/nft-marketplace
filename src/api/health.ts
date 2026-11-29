import { z } from 'zod'
import { api } from './client'

export const healthSchema = z.object({ status: z.literal('ok'), mocks: z.boolean() })
export type Health = z.infer<typeof healthSchema>

export const getHealth = async (signal?: AbortSignal): Promise<Health> =>
  healthSchema.parse((await api.get('/health', { signal })).data)
