import { Link } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import heroDots from '@/assets/icons/hero-dots.svg'
import { nftImage, nftSrcSet } from '@/lib/nftImage'

const art = { src: nftImage('emerald', 480), srcSet: nftSrcSet('emerald') }

export function Hero() {
  return (
    <>
      {/* desktop / tablet */}
      <section aria-labelledby="hero-title" className="relative mt-8 hidden items-center justify-between overflow-hidden rounded-lg bg-linear-to-r from-surface-card via-surface-card/40 to-transparent pl-10 md:flex md:h-[360px] lg:h-[450px]">
        <div className="flex max-w-[600px] flex-col items-end gap-11">
          <div className="flex flex-col gap-8">
            <div className="flex flex-col gap-1">
              <p className="mb-2 text-sm leading-4 font-medium tracking-[0.1em]">Bem-vindo à Kurio</p>
              <h1 id="hero-title" className="text-[clamp(1.6rem,3.4vw,2.7rem)] leading-[1.63] font-bold">
                SEJA DONO DO FUTURO
                <br />
                DA ARTE DIGITAL
              </h1>
              <p className="max-w-[557px] text-sm leading-6 text-text-secondary">
                Descubra NFTs selecionados de criadores emergentes e consagrados. Colecione arte digital rara, apoie artistas e tenha uma parte da cultura da internet.
              </p>
            </div>
            <Link to="/" hash="catalogo" className="flex h-10 w-[140px] items-center justify-center rounded-md bg-primary pr-2 text-base font-bold text-ink">
              EXPLORAR
            </Link>
          </div>
          <img src={heroDots} alt="" className="h-2 w-10" />
        </div>
        <img
          {...art}
          sizes="(min-width: 1024px) 450px, 300px"
          alt="Emerald Ape #042: macaco de óculos e jaqueta verde"
          width={450}
          height={450}
          fetchPriority="high"
          className="mr-10 size-[clamp(260px,31vw,450px)] rounded-3xl object-cover"
        />
      </section>

      {/* mobile */}
      <section aria-label="Boas-vindas" className="relative mt-4 flex items-stretch gap-3 overflow-hidden rounded-[28px] bg-linear-to-br from-primary/25 to-primary/5 p-4 md:hidden">
        <div className="flex flex-1 flex-col justify-between gap-3">
          <p className="text-sm font-medium">Bem-vindo à Kurio</p>
          <p role="heading" aria-level={1} className="text-xl leading-8 font-bold">
            SEJA DONO DA CULTURA DIGITAL
          </p>
          <p className="text-sm text-text-secondary">Descubra NFTs selecionados de criadores do mundo todo.</p>
          <Link to="/" hash="catalogo" className="flex items-center gap-2 text-sm font-bold text-accent">
            EXPLORAR <ArrowRight className="size-4" />
          </Link>
        </div>
        <img {...art} sizes="140px" alt="" width={480} height={480} className="size-[140px] self-center rounded-2xl object-cover" />
      </section>
    </>
  )
}
