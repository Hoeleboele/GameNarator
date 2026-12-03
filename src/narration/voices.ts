import type { VoicePresetName } from '../types'

export interface VoicePreset {
  name: VoicePresetName
  blurb: string
  /** Kokoro voice id used by the AI engine. */
  kokoro: string
  kokoroLabel: string
  language: string
  /** Multipliers applied on top of the user's global rate / pitch. */
  rate: number
  pitch: number
  volume: number
  gender: 'male' | 'female'
  /** Preferred browser voice language prefix for the Web Speech engine. */
  speechLang: string
}

export const VOICE_PRESETS: VoicePreset[] = [
  { name: 'Fantasy Narrator', blurb: 'Warm, storybook British tones', kokoro: 'bm_fable', kokoroLabel: 'Fable', language: 'English (UK)', rate: 0.95, pitch: 1, volume: 1, gender: 'male', speechLang: 'en-GB' },
  { name: 'Male Narrator', blurb: 'Clear, balanced male voice', kokoro: 'am_michael', kokoroLabel: 'Michael', language: 'English (US)', rate: 1, pitch: 0.95, volume: 1, gender: 'male', speechLang: 'en-US' },
  { name: 'Female Narrator', blurb: 'Clear, expressive female voice', kokoro: 'af_heart', kokoroLabel: 'Heart', language: 'English (US)', rate: 1, pitch: 1.05, volume: 1, gender: 'female', speechLang: 'en-US' },
  { name: 'Wise Sage', blurb: 'Slow, thoughtful elder', kokoro: 'bm_george', kokoroLabel: 'George', language: 'English (UK)', rate: 0.85, pitch: 0.8, volume: 1, gender: 'male', speechLang: 'en-GB' },
  { name: 'Dark Villain', blurb: 'Low, menacing and deliberate', kokoro: 'am_onyx', kokoroLabel: 'Onyx', language: 'English (US)', rate: 0.82, pitch: 0.55, volume: 1, gender: 'male', speechLang: 'en-US' },
  { name: 'Noble Hero', blurb: 'Confident and bold', kokoro: 'am_adam', kokoroLabel: 'Adam', language: 'English (US)', rate: 1, pitch: 1.05, volume: 1, gender: 'male', speechLang: 'en-US' },
  { name: 'Ancient Dragon', blurb: 'Deep, slow and thunderous', kokoro: 'bm_lewis', kokoroLabel: 'Lewis', language: 'English (UK)', rate: 0.72, pitch: 0.35, volume: 1, gender: 'male', speechLang: 'en-GB' },
  { name: 'Storyteller', blurb: 'Gentle fireside British voice', kokoro: 'bf_emma', kokoroLabel: 'Emma', language: 'English (UK)', rate: 0.95, pitch: 1, volume: 1, gender: 'female', speechLang: 'en-GB' },
  { name: 'Dungeon Master', blurb: 'Gruff game-master energy', kokoro: 'am_fenrir', kokoroLabel: 'Fenrir', language: 'English (US)', rate: 1, pitch: 0.8, volume: 1, gender: 'male', speechLang: 'en-US' },
  { name: 'Mysterious Whisper', blurb: 'Soft, breathy and secretive', kokoro: 'af_nicole', kokoroLabel: 'Nicole', language: 'English (US)', rate: 0.85, pitch: 0.9, volume: 0.7, gender: 'female', speechLang: 'en-US' },
]

export const VOICE_NAMES = VOICE_PRESETS.map((v) => v.name)

export function getVoice(name: string): VoicePreset {
  return VOICE_PRESETS.find((v) => v.name === name) ?? VOICE_PRESETS[0]
}
