import { login, loginInput } from '@/api/auth'
import { Button } from '@/components/ui/button'
import { Route } from '@/routes/login'
import { AuthCard } from './AuthCard'
import { Field } from './Field'
import { useAuthForm } from './useAuthForm'

export function LoginPage() {
  const { redirect } = Route.useSearch()
  const { form, submit } = useAuthForm(loginInput, login, redirect)
  const { errors, isSubmitting } = form.formState
  return (
    <AuthCard mode="login" redirect={redirect} intro="Entre para gerenciar sua carteira, coleção e perfil de criador.">
      <form onSubmit={submit} noValidate className="grid gap-3" aria-label="Entrar">
        <Field label="contato@email.com" type="email" autoComplete="email" error={errors.email?.message} {...form.register('email')} />
        <Field label="Senha" type="password" autoComplete="current-password" error={errors.password?.message} {...form.register('password')} />
        {errors.root && (
          <p role="alert" className="text-xs text-destructive">
            {errors.root.message}
          </p>
        )}
        <Button type="submit" disabled={isSubmitting} className="h-10 w-full bg-primary text-ink">
          {isSubmitting ? 'Entrando…' : 'Entrar'}
        </Button>
      </form>
    </AuthCard>
  )
}
