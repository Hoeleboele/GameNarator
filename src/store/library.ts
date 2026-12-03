import { create } from 'zustand'
import type { Card, CardSet } from '../types'
import { loadSets, replaceAllSets, saveSets, deleteAudioForCard } from '../lib/db'
import { newCard, nowISO, uid } from '../lib/util'

interface LibraryState {
  sets: CardSet[]
  ready: boolean
  hydrate: () => Promise<void>
  addSet: (name: string, description?: string) => CardSet
  updateSet: (id: string, patch: Partial<Pick<CardSet, 'name' | 'description'>>) => void
  deleteSet: (id: string) => void
  duplicateSet: (id: string) => CardSet | undefined
  reorderSets: (ids: string[]) => void
  addCard: (setId: string, partial: Partial<Card>) => Card | undefined
  updateCard: (cardId: string, patch: Partial<Card>) => void
  deleteCard: (cardId: string) => void
  duplicateCard: (cardId: string) => Card | undefined
  toggleFavorite: (cardId: string) => void
  moveCard: (cardId: string, toSetId: string) => void
  reorderCards: (setId: string, ids: string[]) => void
  markViewed: (cardId: string) => void
  markPlayed: (cardId: string) => void
  /** Adds sets as new copies (fresh ids) so imports never overwrite existing data. */
  importSets: (sets: CardSet[]) => number
  replaceAll: (sets: CardSet[]) => void
}

const mapCard = (sets: CardSet[], cardId: string, fn: (c: Card) => Card) =>
  sets.map((s) => (s.cards.some((c) => c.id === cardId) ? { ...s, cards: s.cards.map((c) => (c.id === cardId ? fn(c) : c)) } : s))

const cloneCard = (c: Card): Card => {
  const now = nowISO()
  return { ...c, id: uid(), plays: 0, lastPlayedAt: undefined, lastViewedAt: undefined, createdAt: now, updatedAt: now }
}

export const useLibrary = create<LibraryState>((set, get) => ({
  sets: [],
  ready: false,

  hydrate: async () => {
    const sets = await loadSets()
    set({ sets, ready: true })
  },

  addSet: (name, description = '') => {
    const now = nowISO()
    const s: CardSet = { id: uid(), name: name.trim() || 'Untitled Set', description: description.trim(), createdAt: now, updatedAt: now, cards: [] }
    set((st) => ({ sets: [...st.sets, s] }))
    return s
  },

  updateSet: (id, patch) =>
    set((st) => ({ sets: st.sets.map((s) => (s.id === id ? { ...s, ...patch, updatedAt: nowISO() } : s)) })),

  deleteSet: (id) => {
    const target = get().sets.find((s) => s.id === id)
    target?.cards.forEach((c) => void deleteAudioForCard(c.id))
    set((st) => ({ sets: st.sets.filter((s) => s.id !== id) }))
  },

  duplicateSet: (id) => {
    const src = get().sets.find((s) => s.id === id)
    if (!src) return undefined
    const now = nowISO()
    const copy: CardSet = { ...src, id: uid(), name: `${src.name} (copy)`, createdAt: now, updatedAt: now, cards: src.cards.map(cloneCard) }
    set((st) => {
      const idx = st.sets.findIndex((s) => s.id === id)
      const sets = [...st.sets]
      sets.splice(idx + 1, 0, copy)
      return { sets }
    })
    return copy
  },

  reorderSets: (ids) =>
    set((st) => {
      const byId = new Map(st.sets.map((s) => [s.id, s]))
      const ordered = ids.map((i) => byId.get(i)).filter(Boolean) as CardSet[]
      const rest = st.sets.filter((s) => !ids.includes(s.id))
      return { sets: [...ordered, ...rest] }
    }),

  addCard: (setId, partial) => {
    if (!get().sets.some((s) => s.id === setId)) return undefined
    const card = newCard(partial)
    set((st) => ({ sets: st.sets.map((s) => (s.id === setId ? { ...s, updatedAt: nowISO(), cards: [...s.cards, card] } : s)) }))
    return card
  },

  updateCard: (cardId, patch) => set((st) => ({ sets: mapCard(st.sets, cardId, (c) => ({ ...c, ...patch, updatedAt: nowISO() })) })),

  deleteCard: (cardId) => {
    void deleteAudioForCard(cardId)
    set((st) => ({ sets: st.sets.map((s) => (s.cards.some((c) => c.id === cardId) ? { ...s, updatedAt: nowISO(), cards: s.cards.filter((c) => c.id !== cardId) } : s)) }))
  },

  duplicateCard: (cardId) => {
    let created: Card | undefined
    set((st) => ({
      sets: st.sets.map((s) => {
        const idx = s.cards.findIndex((c) => c.id === cardId)
        if (idx < 0) return s
        created = { ...cloneCard(s.cards[idx]), name: `${s.cards[idx].name} (copy)` }
        const cards = [...s.cards]
        cards.splice(idx + 1, 0, created)
        return { ...s, updatedAt: nowISO(), cards }
      }),
    }))
    return created
  },

  toggleFavorite: (cardId) => set((st) => ({ sets: mapCard(st.sets, cardId, (c) => ({ ...c, favorite: !c.favorite })) })),

  moveCard: (cardId, toSetId) =>
    set((st) => {
      const card = st.sets.flatMap((s) => s.cards).find((c) => c.id === cardId)
      if (!card) return st
      return {
        sets: st.sets.map((s) => {
          const without = s.cards.filter((c) => c.id !== cardId)
          if (s.id === toSetId) return { ...s, updatedAt: nowISO(), cards: [...without, card] }
          return without.length === s.cards.length ? s : { ...s, updatedAt: nowISO(), cards: without }
        }),
      }
    }),

  reorderCards: (setId, ids) =>
    set((st) => ({
      sets: st.sets.map((s) => {
        if (s.id !== setId) return s
        const byId = new Map(s.cards.map((c) => [c.id, c]))
        const ordered = ids.map((i) => byId.get(i)).filter(Boolean) as Card[]
        return { ...s, cards: [...ordered, ...s.cards.filter((c) => !ids.includes(c.id))] }
      }),
    })),

  markViewed: (cardId) => set((st) => ({ sets: mapCard(st.sets, cardId, (c) => ({ ...c, lastViewedAt: nowISO() })) })),

  markPlayed: (cardId) =>
    set((st) => ({ sets: mapCard(st.sets, cardId, (c) => ({ ...c, plays: (c.plays ?? 0) + 1, lastPlayedAt: nowISO() })) })),

  importSets: (incoming) => {
    const now = nowISO()
    const copies = incoming.map<CardSet>((s) => ({
      id: uid(),
      name: s.name,
      description: s.description ?? '',
      createdAt: now,
      updatedAt: now,
      cards: s.cards.map((c) => ({ ...c, id: uid() })),
    }))
    set((st) => ({ sets: [...st.sets, ...copies] }))
    return copies.reduce((n, s) => n + s.cards.length, 0)
  },

  replaceAll: (sets) => set({ sets }),
}))

export function findCard(sets: CardSet[], cardId: string | undefined): { set: CardSet; card: Card } | undefined {
  if (!cardId) return undefined
  for (const s of sets) {
    const card = s.cards.find((c) => c.id === cardId)
    if (card) return { set: s, card }
  }
  return undefined
}

export const allCards = (sets: CardSet[]) => sets.flatMap((s) => s.cards.map((card) => ({ card, set: s })))

// Persist only the sets whose object identity changed.
let timer: ReturnType<typeof setTimeout> | undefined
let persisted = new Map<string, CardSet>()
let ready = false

useLibrary.subscribe((state, prev) => {
  if (!state.ready) return
  if (!ready) {
    // First hydrate: remember what is already on disk.
    ready = true
    persisted = new Map(state.sets.map((s) => [s.id, s]))
    return
  }
  if (state.sets === prev.sets) return
  clearTimeout(timer)
  timer = setTimeout(flush, 300)
})

async function flush() {
  const { sets } = useLibrary.getState()
  const changed = sets.filter((s) => persisted.get(s.id) !== s)
  const ids = new Set(sets.map((s) => s.id))
  const removed = [...persisted.keys()].filter((id) => !ids.has(id))
  persisted = new Map(sets.map((s) => [s.id, s]))
  try {
    await saveSets(changed, removed, sets.map((s) => s.id))
  } catch (e) {
    console.error('Failed to persist library', e)
    persisted = new Map()
  }
}

/** Flushes pending writes immediately (e.g. when the page is hidden). */
export const flushLibrary = () => {
  clearTimeout(timer)
  return flush()
}

export async function restoreLibrary(sets: CardSet[]) {
  clearTimeout(timer)
  await replaceAllSets(sets)
  persisted = new Map(sets.map((s) => [s.id, s]))
  useLibrary.getState().replaceAll(sets)
}
