import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { api } from './client'
import { NETWORKS } from './nfts'

export const SLOTS = ['primary', 'secondary'] as const
export type Slot = (typeof SLOTS)[number]

const networkIds = NETWORKS.map((n) => n.id) as [string, ...string[]]
const EVM = /^0x[0-9a-fA-F]{40}$/
const SOLANA = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

// Shared by the form and the mock API, so the client and the "server" reject the same inputs.
export const walletInput = z
  .object({
    label: z.string().trim().min(2, 'Use ao menos 2 caracteres.').max(30, 'Use no máximo 30 caracteres.'),
    network: z.enum(networkIds, 'Selecione uma rede.'),
    address: z.string().trim().min(1, 'Informe o endereço da carteira.'),
  })
  .superRefine((v, ctx) => {
    if (!(v.network === 'solana' ? SOLANA : EVM).test(v.address))
      ctx.addIssue({ code: 'custom', path: ['address'], message: v.network === 'solana' ? 'Endereço Solana inválido.' : 'Use um endereço 0x com 40 caracteres hexadecimais.' })
  })
export type WalletInput = z.infer<typeof walletInput>

const walletSchema = z.object({ label: z.string(), network: z.string(), address: z.string() })
const walletsSchema = z.object({ primary: walletSchema.nullable(), secondary: walletSchema.nullable() })
export type Wallets = z.infer<typeof walletsSchema>

// Private cache entry (not in PUBLIC_KEYS): logout or a user switch drops it.
export const walletsQuery = queryOptions({
  queryKey: ['wallets'],
  queryFn: async ({ signal }) => walletsSchema.parse((await api.get('/wallets', { signal })).data),
})

export function useSaveWallet(slot: Slot) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (v: WalletInput) => walletsSchema.parse((await api.put(`/wallets/${slot}`, v)).data),
    onSuccess: (wallets) => qc.setQueryData(walletsQuery.queryKey, wallets),
  })
}
