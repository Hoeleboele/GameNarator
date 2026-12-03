import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { CardSet } from '../types'

export interface AudioRecord {
  key: string
  blob: Blob
  cardId: string
  cardName: string
  voice: string
  mode: string
  duration: number
  size: number
  createdAt: string
}

interface CfnDB extends DBSchema {
  sets: { key: string; value: CardSet }
  meta: { key: string; value: unknown }
  audio: { key: string; value: AudioRecord; indexes: { cardId: string } }
}

let dbPromise: Promise<IDBPDatabase<CfnDB>> | null = null

export function getDB() {
  dbPromise ??= openDB<CfnDB>('card-flavor-narrator', 1, {
    upgrade(db) {
      db.createObjectStore('sets', { keyPath: 'id' })
      db.createObjectStore('meta')
      db.createObjectStore('audio', { keyPath: 'key' }).createIndex('cardId', 'cardId')
    },
  })
  return dbPromise
}

export async function loadSets(): Promise<CardSet[]> {
  const db = await getDB()
  const [sets, order] = await Promise.all([db.getAll('sets'), db.get('meta', 'setOrder')])
  const rank = new Map((order as string[] | undefined)?.map((id, i) => [id, i]) ?? [])
  return sets.sort((a, b) => (rank.get(a.id) ?? 1e9) - (rank.get(b.id) ?? 1e9))
}

export async function saveSets(changed: CardSet[], removedIds: string[], order: string[]) {
  const db = await getDB()
  const tx = db.transaction(['sets', 'meta'], 'readwrite')
  for (const set of changed) tx.objectStore('sets').put(set)
  for (const id of removedIds) tx.objectStore('sets').delete(id)
  tx.objectStore('meta').put(order, 'setOrder')
  await tx.done
}

export async function replaceAllSets(sets: CardSet[]) {
  const db = await getDB()
  const tx = db.transaction(['sets', 'meta'], 'readwrite')
  await tx.objectStore('sets').clear()
  for (const s of sets) tx.objectStore('sets').put(s)
  tx.objectStore('meta').put(
    sets.map((s) => s.id),
    'setOrder',
  )
  await tx.done
}

export async function getAudio(key: string) {
  return (await getDB()).get('audio', key)
}

export async function putAudio(rec: AudioRecord) {
  await (await getDB()).put('audio', rec)
}

export async function listAudio() {
  return (await getDB()).getAll('audio')
}

export async function deleteAudio(key: string) {
  await (await getDB()).delete('audio', key)
}

export async function clearAudio() {
  await (await getDB()).clear('audio')
}

export async function deleteAudioForCard(cardId: string) {
  const db = await getDB()
  const keys = await db.getAllKeysFromIndex('audio', 'cardId', cardId)
  await Promise.all(keys.map((k) => db.delete('audio', k)))
}
