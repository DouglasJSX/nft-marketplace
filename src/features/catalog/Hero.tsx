import { Link } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { nftImage, nftSrcSet } from '@/lib/nftImage'
import { cn } from '@/lib/utils'

const art = { src: nftImage('emerald', 480), srcSet: nftSrcSet('emerald') }

// shortcut: no autoplay (a rotating banner needs a pause control to be accessible); slides change only through the dots.
const SLIDES = [
  {
    title: ['SEJA DONO DO FUTURO', 'DA ARTE DIGITAL'],
    text: 'Descubra NFTs selecionados de criadores emergentes e consagrados. Colecione arte digital rara, apoie artistas e tenha uma parte da cultura da internet.',
    image: 'emerald',
    alt: 'Emerald Ape #042: macaco de óculos e jaqueta verde',
  },
  {
    title: ['COLECIONE EDIÇÕES', 'ÚNICAS DE CRIADORES'],
    text: 'Encontre edições limitadas direto de quem criou e acompanhe cada lançamento antes da revelação pública.',
    image: 'hat',
    alt: 'Sage Nomad #009, arte digital da coleção Sage Nomads',
  },
  {
    title: ['ARTE DIGITAL PARA', 'TODO COLECIONADOR'],
    text: 'Das peças acessíveis às mais raras: filtre por categoria, rede e preço e compre com a carteira que preferir.',
    image: 'golden',
    alt: 'Golden Beat #207, arte digital da coleção Golden Frequencies',
  },
] as const

export function Hero() {
  const [index, setIndex] = useState(0)
  return (
    <>
      {/* desktop / tablet: a carousel; the three dots of the Figma are its slide picker */}
      <section aria-roledescription="carousel" aria-label="Destaques" className="relative mt-8 hidden overflow-hidden rounded-lg bg-linear-to-r from-surface-card via-surface-card/40 to-transparent md:block md:h-[360px] lg:h-[450px]">
        {SLIDES.map((slide, i) => (
          <div
            key={slide.image}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} de ${SLIDES.length}`}
            hidden={i !== index}
            className="flex h-full items-center justify-between pl-10"
          >
            <div className="flex max-w-[600px] flex-col items-end gap-11">
              <div className="flex flex-col gap-8">
                <div className="flex flex-col gap-1">
                  <p className="mb-2 text-sm leading-4 font-medium tracking-[0.1em]">Bem-vindo à Kurio</p>
                  <h1 className="text-[clamp(1.6rem,3.4vw,2.7rem)] leading-[1.63] font-bold">
                    {slide.title[0]}
                    <br />
                    {slide.title[1]}
                  </h1>
                  <p className="max-w-[557px] text-sm leading-6 text-text-secondary">{slide.text}</p>
                </div>
                <Link to="/" hash="catalogo" className="flex h-10 w-[140px] items-center justify-center rounded-md bg-primary pr-2 text-base font-bold text-ink">
                  EXPLORAR
                </Link>
              </div>
              <div role="group" aria-label="Escolher destaque" className="flex items-center gap-2">
                {SLIDES.map((_, d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setIndex(d)}
                    aria-label={`Ir para o destaque ${d + 1}`}
                    aria-current={d === index ? 'true' : undefined}
                    className="group relative flex h-2 items-center after:absolute after:-inset-x-1 after:-inset-y-2 after:content-['']"
                  >
                    <span className={cn('h-2 rounded-full bg-primary transition-all', d === index ? 'w-5' : 'w-2 opacity-50 group-hover:opacity-100')} />
                  </button>
                ))}
              </div>
            </div>
            <img
              src={nftImage(slide.image, 480)}
              srcSet={nftSrcSet(slide.image)}
              sizes="(min-width: 1024px) 450px, 300px"
              alt={slide.alt}
              width={450}
              height={450}
              fetchPriority={i === 0 ? 'high' : undefined}
              loading={i === 0 ? undefined : 'lazy'}
              className="mr-10 size-[clamp(260px,31vw,450px)] rounded-3xl object-cover"
            />
          </div>
        ))}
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
