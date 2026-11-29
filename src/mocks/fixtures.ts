import Big from 'big.js'
import { CATEGORIES, NETWORKS, type Nft } from '@/api/nfts'

// Deterministic catalog: same data on every load so filters, pagination and visual baselines are reproducible.
// 36 items = 4 pages of 9. Order in the array is "recent" order (index 0 is the newest listing).
type Seed = [name: string, image: Nft['image'], cents: number, compareAtCents?: number]

const SEEDS: Seed[] = [
  ['Emerald Ape #042', 'emerald', 119],
  ['Sage Nomad #009', 'hat', 169],
  ['Neon Vessel #552', 'noir', 199, 229],
  ['Cosmic Bloom #118', 'hat', 129],
  ['Violet Nomad #314', 'hat', 139],
  ['Ivory Baron #088', 'noir', 179],
  ['Golden Beat #207', 'golden', 99],
  ['Golden Signal #160', 'golden', 39],
  ['Jade Sentinel #021', 'emerald', 249],
  ['Amber Echo #305', 'golden', 1230],
  ['Onyx Drifter #077', 'noir', 54],
  ['Moss Oracle #190', 'hat', 310, 380],
  ['Saffron Pulse #402', 'golden', 87],
  ['Slate Monarch #013', 'noir', 520],
  ['Fern Warden #266', 'emerald', 145],
  ['Dune Walker #331', 'hat', 2],
  ['Ember Chorus #148', 'golden', 760],
  ['Tidal Ghost #099', 'noir', 415],
  ['Verdant King #005', 'emerald', 880, 950],
  ['Pale Prophet #512', 'hat', 233],
  ['Rust Harmonic #274', 'golden', 61],
  ['Midnight Scholar #450', 'noir', 305],
  ['Clover Regent #038', 'emerald', 199],
  ['Haze Wanderer #387', 'hat', 77],
  ['Copper Tempo #129', 'golden', 142],
  ['Obsidian Muse #601', 'noir', 1099],
  ['Mint Colossus #066', 'emerald', 358],
  ['Lilac Hermit #243', 'hat', 96],
  ['Brass Chorister #171', 'golden', 205],
  ['Shadow Courier #318', 'noir', 48],
  ['Pine Herald #092', 'emerald', 121],
  ['Dusk Pilgrim #425', 'hat', 689],
  ['Honey Static #057', 'golden', 33],
  ['Charcoal Duke #210', 'noir', 275],
  ['Reed Sovereign #139', 'emerald', 940],
  ['Fog Alchemist #366', 'hat', 118],
]

const COLLECTIONS = ['Kurio Apes', 'Neon Vessels', 'Sage Nomads', 'Golden Frequencies', 'Ivory Court', 'Verdant Line']
const ATTRIBUTES = [
  ['Óculos', 'Esmeralda', 'Raro'],
  ['Chapéu', 'Moletom', 'Comum'],
  ['Terno', 'Marfim', 'Épico'],
  ['Fones', 'Dourado', 'Raro'],
]
const IMAGE_ATTR = { emerald: 0, hat: 1, noir: 2, golden: 3 } as const

const sold = (i: number) => i % 11 === 4 // a few fully sold-out items to exercise the "indisponível" state

export const NFTS: Nft[] = SEEDS.map(([name, image, cents, compareCents], i) => ({
  id: `nft-${String(i + 1).padStart(3, '0')}`,
  name,
  image,
  priceEth: new Big(cents).div(100).toFixed(2),
  compareAtEth: compareCents ? new Big(compareCents).div(100).toFixed(2) : null,
  collection: COLLECTIONS[i % COLLECTIONS.length]!,
  category: CATEGORIES[i % CATEGORIES.length]!.id,
  network: NETWORKS[(i * 2 + Math.floor(i / 3)) % NETWORKS.length]!.id,
  tokenId: (name.split('#')[1] ?? String(i)).padStart(4, '0'),
  attributes: ATTRIBUTES[IMAGE_ATTR[image]]!,
  description:
    'Um colecionável digital finalizado à mão da coleção Kurio Editions, verificado na rede, com arte desbloqueável e acesso para colecionadores.',
  rating: 4.8,
  reviewCount: 19 + (i % 7),
  editions: [
    { id: '1-1', label: '1/1', available: i % 4 === 0 && !sold(i) ? 1 : 0 },
    { id: '1-10', label: '1/10', available: sold(i) ? 0 : 2 },
    { id: '1-50', label: '1/50', available: sold(i) ? 0 : 3 + (i % 5) },
    { id: 'open', label: 'ABERTA', available: sold(i) ? 0 : 8 },
  ],
  version: 1,
  isNew: i < 12,
  trending: i % 3 === 0,
}))
