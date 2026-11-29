import social1 from '@/assets/icons/social-1.svg'
import social2 from '@/assets/icons/social-2.svg'
import social3 from '@/assets/icons/social-3.svg'
import social4 from '@/assets/icons/social-4.svg'
import social5 from '@/assets/icons/social-5.svg'

const FEATURES = [
  ['W', 'Segurança da carteira', 'Proteja sua carteira e colecione arte digital verificada com confiança.'],
  ['C', 'Criadores em destaque', 'Conheça artistas, estúdios e comunidades que moldam a cultura digital na rede.'],
  ['D', 'Alertas de lançamentos', 'Receba calendários de cunhagem, novidades de listas de acesso e análises do mercado.'],
] as const

const COLUMNS = [
  ['Meu perfil', ['Meu perfil', 'Minha coleção', 'Atividade', 'Estúdio do criador', 'Lista de interesse']],
  ['Central de ajuda', ['Central de ajuda', 'Como comprar NFTs', 'Carteira e segurança', 'Política do mercado', 'Denunciar item']],
  ['Coleções', ['Arte digital', 'Fotografia', 'Música', 'Arte 3D', 'Utilidade']],
] as const

// Editorial/support pages are out of scope, so link columns are plain text rather than dead links,
// and the newsletter form is shown disabled.
export function Footer() {
  return (
    <footer className="mt-24 bg-surface-card">
      <div className="mx-auto grid max-w-[1200px] gap-8 px-6 py-8 md:grid-cols-2 lg:grid-cols-[repeat(3,1fr)_357px] xl:px-8">
        {FEATURES.map(([letter, title, text]) => (
          <section key={title} className="flex flex-col gap-3 lg:border-r lg:border-primary lg:px-4">
            <span aria-hidden="true" className="flex size-[74px] items-center justify-center rounded-full bg-primary text-2xl font-bold text-ink">
              {letter}
            </span>
            <h2 className="text-[17px] font-bold">{title}</h2>
            <p className="max-w-[204px] text-sm leading-[22px] text-text-secondary">{text}</p>
          </section>
        ))}
        <section className="flex flex-col gap-4 lg:px-4">
          <h2 className="text-lg font-bold">Antecipe-se ao próximo lançamento</h2>
          <form className="flex h-10 overflow-hidden rounded-md bg-surface-dark shadow-[0_0_10px_rgba(10,6,4,0.45)]" onSubmit={(e) => e.preventDefault()}>
            <label htmlFor="newsletter" className="sr-only">
              E-mail
            </label>
            <input
              id="newsletter"
              disabled
              placeholder="digite seu e-mail..."
              title="Newsletter fora do escopo desta demonstração"
              className="min-w-0 flex-1 bg-transparent px-3 text-sm placeholder:text-secondary"
            />
            <button disabled className="w-[85px] bg-primary pr-1 pl-4 text-lg font-bold text-ink disabled:opacity-60">
              Enviar
            </button>
          </form>
          <p className="text-[13px] leading-[22px] text-text-secondary">
            Receba lançamentos selecionados, histórias de criadores e novidades do mercado.
          </p>
        </section>
      </div>
      <div className="bg-surface-dark">
        <div className="mx-auto grid max-w-[1200px] items-center gap-4 px-6 py-8 text-sm leading-[22px] md:grid-cols-[1fr_1fr_1fr_228px] xl:px-8">
          <span className="font-bold tracking-[0.1em]">KURIO</span>
          <p>
            Feito para colecionadores,
            <br />
            criadores e cultura
          </p>
          <a href="mailto:contato@email.com">contato@email.com</a>
          <a href="tel:+551140028922">+55 11 4002 8922</a>
        </div>
      </div>
      <div className="mx-auto grid max-w-[1200px] gap-8 px-6 py-8 sm:grid-cols-2 lg:grid-cols-[repeat(3,1fr)_228px] lg:gap-[124px] xl:px-8">
        {COLUMNS.map(([title, items]) => (
          <section key={title} className="flex flex-col gap-2">
            <h2 className="text-lg font-bold">{title}</h2>
            <ul className="text-sm leading-[30px]">
              {items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ))}
        <section className="flex flex-col gap-8">
          <div className="flex flex-col gap-5">
            <h2 className="text-lg font-bold">Redes sociais</h2>
            <div className="flex gap-2.5" aria-hidden="true">
              {[social1, social2, social3, social4, social5].map((src) => (
                <img key={src} src={src} alt="" className="size-[30px]" />
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-3">
            <h2 className="text-lg font-bold">Carteiras compatíveis</h2>
            <p className="rounded-md border border-border-soft bg-surface-dark px-2 py-1.5 text-[9px] font-bold tracking-[0.01em] whitespace-pre text-accent">
              METAMASK  •  WALLETCONNECT  •  COINBASE
            </p>
          </div>
        </section>
      </div>
      <p className="pb-6 text-center text-sm leading-[30px]">© 2026 Kurio. Propriedade digital para todos.</p>
    </footer>
  )
}
