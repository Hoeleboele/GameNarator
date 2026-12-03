import type { Card, CardSet } from '../types'

export type SortKey = 'relevance' | 'alpha' | 'created' | 'modified' | 'played' | 'favorites'

export interface Filters {
  query: string
  setId: string
  voice: string
  tag: string
  favoritesOnly: boolean
  recentlyNarrated: boolean
  recentlyCreated: boolean
  sort: SortKey
}

export const DEFAULT_FILTERS: Filters = {
  query: '',
  setId: '',
  voice: '',
  tag: '',
  favoritesOnly: false,
  recentlyNarrated: false,
  recentlyCreated: false,
  sort: 'created',
}

export const SORT_LABELS: Record<SortKey, string> = {
  relevance: 'Best match',
  alpha: 'Alphabetical',
  created: 'Recently created',
  modified: 'Recently modified',
  played: 'Most played',
  favorites: 'Favorites first',
}

export interface CardHit {
  card: Card
  set: CardSet
}

const DAY = 86_400_000
const RECENT_DAYS = 14

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

function score(hit: CardHit, tokens: string[]) {
  if (!tokens.length) return 0
  const name = norm(hit.card.name)
  const flavor = norm(hit.card.flavorText)
  const setName = norm(hit.set.name)
  const tags = hit.card.tags.map(norm)
  let total = 0
  for (const t of tokens) {
    let s = 0
    if (name.includes(t)) s += name.startsWith(t) ? 5 : 3
    if (tags.some((tag) => tag.includes(t))) s += 2
    if (setName.includes(t)) s += 1
    if (flavor.includes(t)) s += 1
    if (!s) return -1
    total += s
  }
  return total
}

export function filterCards(sets: CardSet[], f: Filters): CardHit[] {
  const tokens = norm(f.query).split(/\s+/).filter(Boolean)
  const now = Date.now()
  const scored: { hit: CardHit; score: number }[] = []

  for (const set of sets) {
    if (f.setId && set.id !== f.setId) continue
    for (const card of set.cards) {
      if (f.voice && card.voicePreset !== f.voice) continue
      if (f.tag && !card.tags.some((t) => t.toLowerCase() === f.tag.toLowerCase())) continue
      if (f.favoritesOnly && !card.favorite) continue
      if (f.recentlyNarrated && !(card.lastPlayedAt && now - new Date(card.lastPlayedAt).getTime() < RECENT_DAYS * DAY)) continue
      if (f.recentlyCreated && now - new Date(card.createdAt).getTime() > RECENT_DAYS * DAY) continue
      const hit = { card, set }
      const s = score(hit, tokens)
      if (s < 0) continue
      scored.push({ hit, score: s })
    }
  }

  const time = (iso?: string) => (iso ? new Date(iso).getTime() : 0)
  const cmp: Record<SortKey, (a: (typeof scored)[number], b: (typeof scored)[number]) => number> = {
    relevance: (a, b) => b.score - a.score || a.hit.card.name.localeCompare(b.hit.card.name),
    alpha: (a, b) => a.hit.card.name.localeCompare(b.hit.card.name, undefined, { sensitivity: 'base' }),
    created: (a, b) => time(b.hit.card.createdAt) - time(a.hit.card.createdAt),
    modified: (a, b) => time(b.hit.card.updatedAt) - time(a.hit.card.updatedAt),
    played: (a, b) => (b.hit.card.plays ?? 0) - (a.hit.card.plays ?? 0) || time(b.hit.card.lastPlayedAt) - time(a.hit.card.lastPlayedAt),
    favorites: (a, b) => Number(b.hit.card.favorite) - Number(a.hit.card.favorite) || a.hit.card.name.localeCompare(b.hit.card.name),
  }
  const sort: SortKey = f.sort === 'relevance' && !tokens.length ? 'created' : f.sort
  return scored.sort(cmp[sort]).map((s) => s.hit)
}

export function filterSets(sets: CardSet[], query: string) {
  const tokens = norm(query).split(/\s+/).filter(Boolean)
  if (!tokens.length) return []
  return sets.filter((s) => tokens.every((t) => norm(s.name).includes(t) || norm(s.description).includes(t)))
}

export function allTags(sets: CardSet[]): { tag: string; count: number }[] {
  const map = new Map<string, { tag: string; count: number }>()
  for (const s of sets)
    for (const c of s.cards)
      for (const tag of c.tags) {
        const key = tag.toLowerCase()
        const e = map.get(key)
        if (e) e.count++
        else map.set(key, { tag, count: 1 })
      }
  return [...map.values()].sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
}

export function suggestions(sets: CardSet[], query: string, limit = 6): string[] {
  const q = norm(query.trim())
  if (!q) return []
  const pool = new Set<string>()
  for (const s of sets) {
    pool.add(s.name)
    for (const c of s.cards) {
      pool.add(c.name)
      c.tags.forEach((t) => pool.add(t))
    }
  }
  return [...pool]
    .filter((v) => v && norm(v).includes(q) && norm(v) !== q)
    .sort((a, b) => Number(norm(b).startsWith(q)) - Number(norm(a).startsWith(q)) || a.localeCompare(b))
    .slice(0, limit)
}
