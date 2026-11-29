import { useMutation, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { sessionQuery, userSchema, registerInput } from './auth'
import { api } from './client'

export const AVATAR_MAX_BYTES = 200 * 1024
export const AVATAR_TYPES = ['image/png', 'image/jpeg', 'image/webp']
// The avatar travels as a data URL; the "server" checks type and size again instead of trusting the form.
const AVATAR_URL = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/

// Shared by the forms and the mock API.
export const profileInput = z.object({
  displayName: z.string().trim().min(2, 'Use ao menos 2 caracteres.').max(40, 'Use no máximo 40 caracteres.'),
  username: registerInput.shape.username,
  email: registerInput.shape.email,
  avatar: z
    .string()
    .max(Math.ceil((AVATAR_MAX_BYTES * 4) / 3) + 64, 'A imagem deve ter até 200 KB.')
    .regex(AVATAR_URL, 'Use uma imagem PNG, JPG ou WebP.')
    .nullable(),
})
export type ProfileInput = z.infer<typeof profileInput>

export const passwordInput = z.object({
  currentPassword: z.string().min(1, 'Informe a senha atual.'),
  newPassword: registerInput.shape.password,
})
export const passwordForm = passwordInput.extend({ confirm: z.string() }).refine((v) => v.newPassword === v.confirm, {
  path: ['confirm'],
  message: 'As senhas não coincidem.',
})
export type PasswordForm = z.infer<typeof passwordForm>

export function useSaveProfile() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (v: ProfileInput) => userSchema.parse((await api.put('/profile', v)).data),
    onSuccess: (user) => qc.setQueryData(sessionQuery.queryKey, user), // header and forms read the session user
  })
}

export const useChangePassword = () =>
  useMutation({
    mutationFn: async (v: z.infer<typeof passwordInput>) => void (await api.put('/profile/password', v)),
  })
