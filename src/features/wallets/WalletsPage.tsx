import { useId, type ReactNode } from 'react'
import { Controller, useForm, useWatch, type Control, type FieldValues, type Path, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { ApiError } from '@/api/client'
import { NETWORKS } from '@/api/nfts'
import { useSaveWallet, walletInput, walletsQuery, type Slot, type WalletInput, type Wallets } from '@/api/wallets'
import { ErrorState } from '@/components/ErrorState'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { ProfileNav } from '@/features/profile/ProfileNav'

export const control = 'h-10 w-full rounded-[3px] border border-border bg-ink px-3 text-sm text-text-primary placeholder:text-secondary aria-invalid:border-destructive'

// The shadcn Select bound to a form's `network` field. The trigger is a button, so the label, aria-invalid and focus-on-error all work as for inputs.
export function NetworkSelect<T extends FieldValues>({ form, a11y }: { form: { control: Control<T> }; a11y: A11y }) {
  return (
    <Controller
      control={form.control}
      name={'network' as Path<T>}
      render={({ field }) => (
        <Select value={field.value ?? ''} onValueChange={field.onChange}>
          <SelectTrigger {...a11y} ref={field.ref} onBlur={field.onBlur} className={control}>
            <SelectValue placeholder="Selecione uma rede" />
          </SelectTrigger>
          <SelectContent>
            {NETWORKS.map((n) => (
              <SelectItem key={n.id} value={n.id}>
                {n.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    />
  )
}

const EMPTY = { label: '', network: '', address: '' } as unknown as WalletInput
type A11y = { id: string; 'aria-invalid'?: true; 'aria-describedby'?: string }
const TITLES: Record<Slot, string> = { primary: 'Carteira principal', secondary: 'Carteira secundária' }

export function Labelled({ label, error, children }: { label: string; error?: string; children: (p: A11y) => ReactNode }) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-[15px] text-foreground">
        {label}
        <span aria-hidden="true" className="text-[22px] leading-none text-coral">
          {' '}
          *
        </span>
      </label>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': error ? `${id}-err` : undefined })}
      {error && (
        <p id={`${id}-err`} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

function WalletForm({ slot, wallets }: { slot: Slot; wallets: Wallets }) {
  const saved = wallets[slot]
  const save = useSaveWallet(slot)
  const form = useForm<WalletInput>({
    resolver: zodResolver(walletInput as never) as unknown as Resolver<WalletInput>,
    values: saved ?? EMPTY, // refilled whenever the saved wallet changes
  })
  const { errors, isSubmitting } = form.formState
  const [address, network] = useWatch({ control: form.control, name: ['address', 'network'] })
  // Same rule as the API duplicate check: address (any case) and network.
  const same = slot === 'secondary' && Boolean(wallets.primary) && address.toLowerCase() === wallets.primary?.address.toLowerCase() && network === wallets.primary?.network

  const submit = form.handleSubmit(async (values) => {
    try {
      await save.mutateAsync(values)
    } catch (e) {
      if (!(e instanceof ApiError)) throw e
      const fields = Object.entries(e.fields ?? {})
      fields.forEach(([name, message]) => form.setError(name as Path<WalletInput>, { message }))
      if (!fields.length) form.setError('root', { message: e.status === null ? 'Sem conexão. Tente novamente.' : e.message })
    }
  })

  return (
    <section aria-labelledby={`${slot}-title`} className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id={`${slot}-title`} className="text-[17px] font-bold text-foreground">
            {TITLES[slot]}
          </h2>
          {slot === 'secondary' && wallets.primary && (
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                checked={same}
                onChange={(e) => {
                  save.reset() // the "saved" notice belongs to the previous values
                  form.reset(e.target.checked ? wallets.primary! : (saved ?? EMPTY))
                }}
                className="size-4 accent-primary"
              />
              Igual à carteira principal
            </label>
          )}
        </div>
        <p className="break-all text-sm text-text-secondary">
          {saved
            ? `${saved.label} · ${NETWORKS.find((n) => n.id === saved.network)?.label} · ${saved.address}`
            : slot === 'primary'
              ? 'Estas carteiras ficam disponíveis no pagamento e para receber NFTs comprados.'
              : 'Você ainda não adicionou uma carteira secundária.'}
        </p>
      </div>
      <form onSubmit={submit} noValidate aria-label={TITLES[slot]} className="grid gap-6 md:grid-cols-2">
        <Labelled label="Nome de exibição" error={errors.label?.message}>
          {(p) => <input {...p} autoComplete="off" className={control} {...form.register('label')} />}
        </Labelled>
        <Labelled label="Rede" error={errors.network?.message}>
          {(p) => <NetworkSelect form={form} a11y={p} />}
        </Labelled>
        <div className="md:col-span-2">
          <Labelled label="Endereço da carteira" error={errors.address?.message}>
            {(p) => <input {...p} autoComplete="off" spellCheck={false} placeholder="Endereço 0x da carteira" className={control} {...form.register('address')} />}
          </Labelled>
        </div>
        {errors.root && (
          <p role="alert" className="text-xs text-destructive md:col-span-2">
            {errors.root.message}
          </p>
        )}
        <div className="flex items-center gap-4 md:col-span-2">
          <Button type="submit" disabled={isSubmitting} className="h-10 rounded-[3px] bg-primary px-4 text-sm font-bold text-ink">
            {isSubmitting ? 'Salvando…' : saved ? 'Atualizar carteira' : 'Salvar carteira'}
          </Button>
          {save.isSuccess && !form.formState.isDirty && (
            <p role="status" className="text-sm text-accent">
              Carteira salva.
            </p>
          )}
        </div>
      </form>
    </section>
  )
}

export function WalletsPage() {
  const { data, error, isPending, isFetching, refetch } = useQuery(walletsQuery)
  return (
    <main className="mx-auto flex w-full max-w-300 flex-col gap-8 px-4 py-8 md:flex-row md:px-0">
      <ProfileNav />
      <div className="flex min-w-0 flex-1 flex-col gap-10">
        <h1 className="text-lg font-bold text-foreground">Carteiras</h1>
        {isPending ? (
          <div aria-hidden="true" className="flex flex-col gap-4">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-10" />
            ))}
          </div>
        ) : error ? (
          <ErrorState
            title="Não foi possível carregar as carteiras"
            message={error instanceof ApiError && error.status !== null ? error.message : 'Sem conexão. Tente novamente.'}
            onRetry={() => void refetch()}
            retrying={isFetching}
          />
        ) : (
          <>
            <WalletForm slot="primary" wallets={data} />
            <WalletForm slot="secondary" wallets={data} />
          </>
        )}
      </div>
    </main>
  )
}
