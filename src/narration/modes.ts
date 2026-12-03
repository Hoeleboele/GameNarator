import type { Card, NarrationModeId, Settings, VoicePresetName } from '../types'
import { getVoice } from './voices'

export interface NarrationMode {
  id: NarrationModeId
  label: string
  description: string
  rate: number
  /** Multipliers of the user's base pause. */
  namePause: number
  sentencePause: number
  clausePause: number
}

export const MODES: NarrationMode[] = [
  { id: 'standard', label: 'Standard', description: 'Normal narration', rate: 1, namePause: 1, sentencePause: 0.5, clausePause: 0 },
  { id: 'storytelling', label: 'Storytelling', description: 'Dramatic pacing, enhanced pauses', rate: 0.95, namePause: 1.3, sentencePause: 0.9, clausePause: 0.3 },
  { id: 'dungeon-master', label: 'Dungeon Master', description: 'RPG-style introduction', rate: 0.98, namePause: 1.2, sentencePause: 0.7, clausePause: 0.15 },
  { id: 'epic-fantasy', label: 'Epic Fantasy', description: 'Grand, sweeping pacing', rate: 0.9, namePause: 1.6, sentencePause: 1.1, clausePause: 0.3 },
  { id: 'horror', label: 'Horror', description: 'Slow and suspenseful delivery', rate: 0.78, namePause: 2, sentencePause: 1.5, clausePause: 0.6 },
  { id: 'character', label: 'Character Voice', description: 'Narrator names it, the card speaks its own words', rate: 0.97, namePause: 1.2, sentencePause: 0.6, clausePause: 0.1 },
]

export const getMode = (id: string) => MODES.find((m) => m.id === id) ?? MODES[0]

export interface Segment {
  text: string
  voice: VoicePresetName
  /** Silence after the segment in ms. */
  pauseAfter: number
  rate: number
  pitch: number
  volume: number
}

export interface NarrationPlan {
  segments: Segment[]
  voice: VoicePresetName
  mode: NarrationModeId
}

const stripQuotes = (s: string) => s.trim().replace(/^[\s"“”'‘’«»]+|[\s"“”'‘’«»]+$/g, '').trim()

function splitSentences(text: string): string[] {
  const parts = text.replace(/\s+/g, ' ').match(/[^.!?…]+(?:[.!?…]+["”')\]]*|$)/g) ?? [text]
  return parts.map((p) => p.trim()).filter(Boolean)
}

function splitClauses(sentence: string): string[] {
  const parts = sentence.split(/(?<=[,;:—–])\s+/).filter(Boolean)
  // Avoid creating tiny fragments that sound choppy.
  const merged: string[] = []
  for (const p of parts) {
    if (merged.length && merged[merged.length - 1].length < 14) merged[merged.length - 1] += ' ' + p
    else merged.push(p)
  }
  return merged.length ? merged : [sentence]
}

export function effectiveVoice(card: Pick<Card, 'voicePreset'>, settings: Settings): VoicePresetName {
  return card.voicePreset || settings.defaultVoice
}

/** Turns a card into the ordered list of spoken segments for the selected mode. */
export function buildPlan(card: Card, settings: Settings): NarrationPlan {
  const mode = getMode(card.narration?.mode ?? settings.defaultMode)
  const voiceName = effectiveVoice(card, settings)
  const baseRate = (card.narration?.rate ?? settings.rate) * mode.rate
  const basePitch = card.narration?.pitch ?? settings.pitch
  const pause = settings.pauseMs

  const seg = (text: string, voice: VoicePresetName, pauseAfter: number): Segment => {
    const preset = getVoice(voice)
    return {
      text,
      voice,
      pauseAfter: Math.round(pauseAfter),
      rate: Math.min(2, Math.max(0.5, baseRate * preset.rate)),
      pitch: Math.min(2, Math.max(0.1, basePitch * preset.pitch)),
      volume: Math.min(1, settings.volume * preset.volume),
    }
  }

  const segments: Segment[] = []
  const name = card.name.trim()
  const narratorVoice: VoicePresetName = mode.id === 'character' ? 'Fantasy Narrator' : voiceName

  if (name) {
    let intro = name.replace(/[.!?]+$/, '')
    if (mode.id === 'dungeon-master') intro = `You encounter: ${intro}`
    segments.push(seg(`${intro}.`, narratorVoice, pause * mode.namePause))
  }

  const flavor = stripQuotes(card.flavorText)
  if (flavor) {
    const sentences = splitSentences(flavor)
    sentences.forEach((sentence, si) => {
      const lastSentence = si === sentences.length - 1
      const clauses = mode.clausePause > 0 ? splitClauses(sentence) : [sentence]
      clauses.forEach((clause, ci) => {
        const lastClause = ci === clauses.length - 1
        const gap = lastClause ? (lastSentence ? 0 : pause * mode.sentencePause) : pause * mode.clausePause
        segments.push(seg(clause, voiceName, gap))
      })
    })
  }

  if (!segments.length) segments.push(seg('This card is empty.', voiceName, 0))
  return { segments, voice: voiceName, mode: mode.id }
}

export const planText = (plan: NarrationPlan) => plan.segments.map((s) => s.text).join(' ')
