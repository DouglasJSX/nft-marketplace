// In-memory mock database mirrored in localStorage, so accounts survive a refresh. Every mutation goes through commit().
export type StoredUser = { id: string; username: string; email: string; salt: string; hash: string; displayName?: string; avatar?: string | null }
import type { Order } from '@/api/orders'

type Wallet = { label: string; network: string; address: string }
// The order as the client sees it, plus what the "server" needs: owner, idempotency key + body, and how it will end.
export type StoredOrder = Order & { userId: string; key: string; body: string; resolveAt: number; outcome: 'confirmed' | 'declined' }
type Db = {
  users: StoredUser[]
  sessions: Record<string, { userId: string; expiresAt: number }>
  favorites: Record<string, string[]> // userId -> NFT ids, oldest first
  wallets: Record<string, { primary?: Wallet | null; secondary?: Wallet | null }> // userId -> wallets
  carts: Record<string, { items: { nftId: string; editionId: string; qty: number }[]; coupon: string | null }> // key: userId, or `guest:<cart id>`
  orders: StoredOrder[]
  catalog: Record<string, { priceEth: string; available: Record<string, number>; version: number }> // live changes over the fixtures
}

const KEY = 'gm:db:v1'
export const SESSION_TTL_MS = 60 * 60 * 1000

const load = (): Db => {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return { favorites: {}, carts: {}, wallets: {}, orders: [], catalog: {}, ...(JSON.parse(raw) as Partial<Db>) } as Db // collections added later are missing in older saved dbs
  } catch {
    /* corrupt or blocked storage: start clean */
  }
  return { users: [], sessions: {}, favorites: {}, carts: {}, wallets: {}, orders: [], catalog: {} }
}

export const db: Db = load()

export function commit() {
  try {
    localStorage.setItem(KEY, JSON.stringify(db))
  } catch {
    /* storage blocked: the db lives for this page load only */
  }
}

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
// Passwords are never stored in clear: SHA-256 over a per-user random salt + password.
export const hashPassword = async (password: string, salt: string) =>
  hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + password)))

export async function createUser(username: string, email: string, password: string): Promise<StoredUser> {
  const salt = crypto.randomUUID()
  const user = { id: crypto.randomUUID(), username, email: email.toLowerCase(), salt, hash: await hashPassword(password, salt) }
  db.users.push(user)
  commit()
  return user
}

export function openSession(userId: string) {
  const token = crypto.randomUUID()
  db.sessions[token] = { userId, expiresAt: Date.now() + SESSION_TTL_MS }
  commit()
  return token
}

export function userFromToken(header: string | null) {
  const token = header?.match(/^Bearer (.+)$/)?.[1]
  const session = token ? db.sessions[token] : undefined
  if (!token || !session) return null
  if (session.expiresAt < Date.now()) {
    delete db.sessions[token]
    commit()
    return null
  }
  return { token, user: db.users.find((u) => u.id === session.userId) ?? null }
}

// For the Playwright "session expired" scenario.
export function expireAllSessions() {
  db.sessions = {}
  commit()
}

// Demo account so a reviewer can sign in without registering first (fictitious credentials).
// Two accounts, so user isolation (favorites, cart, orders) can be checked without registering.
for (const [username, email, password] of [
  ['demo', 'demo@kurio.test', 'Demo1234!'],
  ['colecionador', 'colecionador@kurio.test', 'Colecao1234!'],
] as const)
  if (!db.users.some((u) => u.email === email)) await createUser(username, email, password)
