import type { BackupFile, Card, CardSet, Settings } from '../types'
import { VOICE_NAMES } from '../narration/voices'
import { MODES } from '../narration/modes'
import { newCard, nowISO, uid } from './util'

export function buildExport(type: BackupFile['type'], sets: CardSet[], settings?: Settings): BackupFile {
  return { app: 'card-flavor-narrator', version: 1, type, exportedAt: nowISO(), sets, ...(settings ? { settings } : {}) }
}

type Raw = Record<string, unknown>
const isObj = (v: unknown): v is Raw => !!v && typeof v === 'object' && !Array.isArray(v)
const str = (v: unknown) => (typeof v === 'string' ? v : '')

function normalizeCard(raw: unknown): Card | null {
  if (!isObj(raw)) return null
  const name = str(raw.name ?? raw.title).trim()
  const flavorText = str(raw.flavorText ?? raw.flavor ?? raw.text)
  if (!name && !flavorText) return null
  const voice = str(raw.voicePreset)
  const narration = isObj(raw.narration) ? raw.narration : undefined
  const mode = narration && MODES.find((m) => m.id === narration.mode)?.id
  const num = (v: unknown) => (typeof v === 'number' && isFinite(v) ? v : undefined)
  const image = str(raw.image)
  const iso = (v: unknown) => (typeof v === 'string' && !isNaN(Date.parse(v)) ? v : undefined)
  const created = iso(raw.createdAt)
  return newCard({
    name,
    flavorText,
    ...(created ? { createdAt: created, updatedAt: iso(raw.updatedAt) ?? created } : {}),
    plays: typeof raw.plays === 'number' && raw.plays > 0 ? Math.floor(raw.plays) : 0,
    lastPlayedAt: iso(raw.lastPlayedAt),
    image: /^data:image\/(png|jpe?g|webp)/.test(image) || /^https?:\/\//.test(image) ? image : '',
    thumbnail: /^data:image\//.test(str(raw.thumbnail)) ? str(raw.thumbnail) : undefined,
    tags: Array.isArray(raw.tags) ? raw.tags.filter((t): t is string => typeof t === 'string').map((t) => t.trim()).filter(Boolean) : [],
    voicePreset: VOICE_NAMES.includes(voice as never) ? (voice as Card['voicePreset']) : 'Fantasy Narrator',
    favorite: raw.favorite === true,
    narration: narration ? { mode, rate: num(narration.rate), pitch: num(narration.pitch) } : undefined,
  })
}

function normalizeSet(raw: unknown): CardSet | null {
  if (!isObj(raw)) return null
  const name = str(raw.setName ?? raw.name).trim() || 'Imported Set'
  const cards = (Array.isArray(raw.cards) ? raw.cards : []).map(normalizeCard).filter((c): c is Card => !!c)
  const now = nowISO()
  return { id: uid(), name, description: str(raw.description), createdAt: now, updatedAt: now, cards }
}

export interface ParsedImport {
  type: BackupFile['type']
  sets: CardSet[]
  settings?: Settings
}

/** Accepts full backups plus the simpler `{ setName, cards }` / bare card formats. */
export function parseImport(text: string): ParsedImport {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('That file is not valid JSON.')
  }

  let type: ParsedImport['type'] = 'collection'
  let rawSets: unknown[] = []
  let settings: Settings | undefined

  if (Array.isArray(data)) {
    rawSets = [{ name: 'Imported Cards', cards: data }]
    type = 'card'
  } else if (isObj(data)) {
    if (Array.isArray(data.sets)) {
      rawSets = data.sets
      if (data.type === 'backup' || data.type === 'set' || data.type === 'card') type = data.type
      if (data.type === 'backup' && isObj(data.settings)) settings = data.settings as unknown as Settings
    } else if (Array.isArray(data.cards)) {
      rawSets = [data]
      type = 'set'
    } else if (data.name || data.flavorText) {
      rawSets = [{ name: 'Imported Cards', cards: [data] }]
      type = 'card'
    }
  }

  const sets = rawSets.map(normalizeSet).filter((s): s is CardSet => !!s)
  if (!sets.length) throw new Error('No cards or sets were found in this file.')
  return { type, sets, settings }
}

/* ----- Share links ----- */

const toB64Url = (bytes: Uint8Array) => {
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

const fromB64Url = (s: string) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream)
  return new Uint8Array(await new Response(out).arrayBuffer())
}

/** Share links carry text only (no artwork) to keep URLs short. */
export async function createShareLink(sets: CardSet[]): Promise<string> {
  const slim = sets.map((s) => ({
    setName: s.name,
    description: s.description,
    cards: s.cards.map((c) => ({ name: c.name, flavorText: c.flavorText, tags: c.tags, voicePreset: c.voicePreset })),
  }))
  const json = new TextEncoder().encode(JSON.stringify({ sets: slim }))
  const compressed = typeof CompressionStream !== 'undefined'
  const payload = compressed ? 'z' + toB64Url(await pipe(json, new CompressionStream('deflate-raw'))) : 'j' + toB64Url(json)
  const base = location.href.split('#')[0]
  return `${base}#/import?d=${payload}`
}

export async function readShareLink(payload: string): Promise<ParsedImport> {
  const kind = payload[0]
  let bytes = fromB64Url(payload.slice(1))
  if (kind === 'z') bytes = await pipe(bytes, new DecompressionStream('deflate-raw'))
  else if (kind !== 'j') throw new Error('This share link is not valid.')
  return parseImport(new TextDecoder().decode(bytes))
}
