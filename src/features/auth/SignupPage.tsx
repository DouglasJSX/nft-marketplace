import { z } from 'zod'
import { register, registerInput } from '@/api/auth'
import { Button } from '@/components/ui/button'
import { Route } from '@/routes/cadastro'
import { AuthCard } from './AuthCard'
import { Field } from './Field'
import { useAuthForm } from './useAuthForm'

const schema = registerInput
  .extend({ confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'As senhas não coincidem.' })

// The confirmation is a UI-only field: strip it before the request.
const send = ({ username, email, password }: z.infer<typeof schema>) => register({ username, email, password })

export function SignupPage() {
  const { redirect } = Route.useSearch()
  const { form, submit } = useAuthForm(schema, send, redirect)
  const { errors, isSubmitting } = form.formState
  return (
    <AuthCard mode="signup" redirect={redirect} intro="Crie seu perfil de colecionador e conecte uma carteira quando quiser.">
      <form onSubmit={submit} noValidate className="grid gap-3" aria-label="Criar conta">
        <Field label="Nome de usuário" autoComplete="username" error={errors.username?.message} {...form.register('username')} />
        <Field label="Digite seu e-mail" type="email" autoComplete="email" error={errors.email?.message} {...form.register('email')} />
        <Field label="Senha" type="password" autoComplete="new-password" error={errors.password?.message} {...form.register('password')} />
        <Field label="Confirmar senha" type="password" autoComplete="new-password" error={errors.confirm?.message} {...form.register('confirm')} />
        {errors.root && (
          <p role="alert" className="text-xs text-destructive">
            {errors.root.message}
          </p>
        )}
        <Button type="submit" disabled={isSubmitting} className="h-10 w-full bg-primary text-ink">
          {isSubmitting ? 'Criando…' : 'Criar conta'}
        </Button>
      </form>
    </AuthCard>
  )
}
