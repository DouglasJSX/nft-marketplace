import { useRef, useState } from 'react'
import { useForm, useWatch, type FieldValues, type Path, type UseFormReturn } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { sessionQuery, type User } from '@/api/auth'
import { ApiError } from '@/api/client'
import { AVATAR_MAX_BYTES, AVATAR_TYPES, passwordForm, profileInput, useChangePassword, useSaveProfile, type PasswordForm, type ProfileInput } from '@/api/profile'
import { Field } from '@/features/auth/Field'
import { Button } from '@/components/ui/button'
import { Labelled, control } from '@/features/wallets/WalletsPage'
import { ProfileNav } from './ProfileNav'

// Server field errors go onto the form; anything else becomes a form-level message.
function showApiError<T extends FieldValues>(form: UseFormReturn<T>, e: unknown) {
  if (!(e instanceof ApiError)) throw e
  const fields = Object.entries(e.fields ?? {})
  fields.forEach(([name, message]) => form.setError(name as Path<T>, { message }))
  if (!fields.length)
    form.setError('root', {
      message: e.status === null ? 'Sem conexão. Tente novamente.' : e.message,
    })
}

const readFile = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = () => reject(r.error)
    r.readAsDataURL(file)
  })

const submitButton = 'h-10 rounded-[3px] bg-primary px-4 text-sm font-bold text-ink'

function ProfileForm({ user }: { user: User }) {
  const save = useSaveProfile()
  const form = useForm<ProfileInput>({
    resolver: zodResolver(profileInput as never) as never,
    values: {
      displayName: user.displayName,
      username: user.username,
      email: user.email,
      avatar: user.avatar,
    },
  })
  const { errors, isSubmitting, isDirty } = form.formState
  const avatar = useWatch({ control: form.control, name: 'avatar' })
  const [avatarError, setAvatarError] = useState<string>()
  const picker = useRef<HTMLInputElement>(null)

  const pick = async (file?: File) => {
    if (!file) return
    save.reset()
    if (!AVATAR_TYPES.includes(file.type)) return setAvatarError('Use uma imagem PNG, JPG ou WebP.')
    if (file.size > AVATAR_MAX_BYTES) return setAvatarError('A imagem deve ter até 200 KB.')
    setAvatarError(undefined)
    form.setValue('avatar', await readFile(file), { shouldDirty: true })
  }

  const submit = form.handleSubmit(async (v) => {
    try {
      await save.mutateAsync(v)
    } catch (e) {
      showApiError(form, e)
    }
  })
  const avatarMessage = avatarError ?? errors.avatar?.message

  return (
    <form onSubmit={submit} noValidate aria-label="Dados do perfil" className="grid gap-6 md:grid-cols-2">
      <Labelled label="Nome de exibição" error={errors.displayName?.message}>
        {(p) => <input {...p} autoComplete="name" className={control} {...form.register('displayName')} />}
      </Labelled>
      <Labelled label="Nome de usuário" error={errors.username?.message}>
        {(p) => <input {...p} autoComplete="username" className={control} {...form.register('username')} />}
      </Labelled>
      <Labelled label="E-mail" error={errors.email?.message}>
        {(p) => <input {...p} type="email" autoComplete="email" className={control} {...form.register('email')} />}
      </Labelled>
      <div className="flex flex-col gap-1">
        <span id="avatar-label" className="text-[15px] text-foreground">
          Avatar
        </span>
        <div className="flex items-center gap-4">
          <div className="size-12 shrink-0 overflow-hidden rounded-full bg-surface-card">{avatar && <img src={avatar} alt="Avatar atual" className="size-full object-cover" />}</div>
          <input ref={picker} type="file" accept={AVATAR_TYPES.join(',')} aria-labelledby="avatar-label" className="sr-only" tabIndex={-1} onChange={(e) => {
              void pick(e.target.files?.[0])
              e.target.value = '' // so the same file can be picked again
            }} />
          <Button type="button" onClick={() => picker.current?.click()} className="h-9 rounded-[3px] bg-primary px-4 text-sm font-bold text-ink">
            Alterar
          </Button>
          {avatar && (
            <button
              type="button"
              onClick={() => {
                setAvatarError(undefined)
                save.reset()
                form.setValue('avatar', null, { shouldDirty: true })
              }}
              className="text-sm text-foreground underline"
            >
              Remover
            </button>
          )}
        </div>
        {avatarMessage && (
          <p role="alert" className="text-xs text-destructive">
            {avatarMessage}
          </p>
        )}
      </div>
      {errors.root && (
        <p role="alert" className="text-xs text-destructive md:col-span-2">
          {errors.root.message}
        </p>
      )}
      <div className="flex items-center gap-4 md:col-span-2">
        <Button type="submit" disabled={isSubmitting} className={submitButton}>
          {isSubmitting ? 'Salvando…' : 'Salvar'}
        </Button>
        {save.isSuccess && !isDirty && (
          <p role="status" className="text-sm text-accent">
            Perfil salvo.
          </p>
        )}
      </div>
    </form>
  )
}

function PasswordSection() {
  const change = useChangePassword()
  const form = useForm<PasswordForm>({
    resolver: zodResolver(passwordForm as never) as never,
    defaultValues: { currentPassword: '', newPassword: '', confirm: '' },
  })
  const { errors, isSubmitting } = form.formState
  const submit = form.handleSubmit(async ({ currentPassword, newPassword }) => {
    try {
      await change.mutateAsync({ currentPassword, newPassword })
      form.reset()
    } catch (e) {
      showApiError(form, e)
    }
  })
  return (
    <section aria-labelledby="password-title" className="flex max-w-[480px] flex-col gap-4">
      <h2 id="password-title" className="text-[17px] font-bold text-foreground">
        Alterar senha
      </h2>
      <form onSubmit={submit} noValidate aria-label="Alterar senha" className="flex flex-col gap-4">
        <Field label="Senha atual" type="password" autoComplete="current-password" error={errors.currentPassword?.message} {...form.register('currentPassword')} />
        <Field label="Nova senha" type="password" autoComplete="new-password" error={errors.newPassword?.message} {...form.register('newPassword')} />
        <Field label="Confirmar nova senha" type="password" autoComplete="new-password" error={errors.confirm?.message} {...form.register('confirm')} />
        {errors.root && (
          <p role="alert" className="text-xs text-destructive">
            {errors.root.message}
          </p>
        )}
        <div className="flex items-center gap-4">
          <Button type="submit" disabled={isSubmitting} className={submitButton}>
            {isSubmitting ? 'Salvando…' : 'Alterar senha'}
          </Button>
          {change.isSuccess && !isSubmitting && (
            <p role="status" className="text-sm text-accent">
              Senha alterada.
            </p>
          )}
        </div>
      </form>
    </section>
  )
}

export function ProfilePage() {
  const { data: user } = useQuery(sessionQuery)
  return (
    <main className="mx-auto flex w-full max-w-300 flex-col gap-8 px-4 py-8 md:flex-row md:px-0">
      <ProfileNav />
      <div className="flex min-w-0 flex-1 flex-col gap-10">
        <h1 className="text-lg font-bold text-foreground">Perfil do colecionador</h1>
        {user && (
          <>
            <ProfileForm user={user} />
            <PasswordSection />
          </>
        )}
      </div>
    </main>
  )
}
