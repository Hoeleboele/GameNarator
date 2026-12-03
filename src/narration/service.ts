import type { Card, Settings } from '../types'
import { getAudio, putAudio, type AudioRecord } from '../lib/db'
import { encodeWav } from './audio'
import { kokoro } from './kokoro'
import { buildPlan, type NarrationPlan, type Segment } from './modes'
import { getVoice } from './voices'

const clampSpeed = (n: number) => Math.min(1.6, Math.max(0.5, n))

async function hash(text: string): Promise<string> {
  if (globalThis.crypto?.subtle) {
    const buf = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text))
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
  }
  let h = 5381
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0
  return (h >>> 0).toString(16)
}

function workerSegments(segments: Segment[]) {
  return segments.map((s) => ({
    text: s.text,
    voice: getVoice(s.voice).kokoro,
    speed: clampSpeed(s.rate),
    pauseAfter: s.pauseAfter,
  }))
}

export async function narrationKey(plan: NarrationPlan) {
  return hash('v1|' + JSON.stringify(workerSegments(plan.segments)))
}

export async function findCachedNarration(card: Card, settings: Settings) {
  const plan = buildPlan(card, settings)
  return getAudio(await narrationKey(plan))
}

/** Synthesizes one playback segment without saving it to the audio cache. */
export function generateSegment(segment: Segment) {
  return kokoro.generate(workerSegments([segment]))
}

/** Returns the cached WAV for a card, synthesizing it with Kokoro when missing. */
export async function ensureNarration(card: Card, settings: Settings): Promise<AudioRecord> {
  const plan = buildPlan(card, settings)
  const key = await narrationKey(plan)
  const cached = await getAudio(key)
  if (cached) return cached

  const { audio, sampleRate } = await kokoro.generate(workerSegments(plan.segments))
  const blob = encodeWav(audio, sampleRate)
  const record: AudioRecord = {
    key,
    blob,
    cardId: card.id,
    cardName: card.name,
    voice: plan.voice,
    mode: plan.mode,
    duration: audio.length / sampleRate,
    size: blob.size,
    createdAt: new Date().toISOString(),
  }
  await putAudio(record)
  return record
}
