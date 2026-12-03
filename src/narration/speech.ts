import type { Settings } from '../types'
import type { VoicePreset } from './voices'

export const speechSupported = () => typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined'

export function loadSpeechVoices(): Promise<SpeechSynthesisVoice[]> {
  if (!speechSupported()) return Promise.resolve([])
  const now = speechSynthesis.getVoices()
  if (now.length) return Promise.resolve(now)
  return new Promise((resolve) => {
    const done = () => resolve(speechSynthesis.getVoices())
    speechSynthesis.addEventListener('voiceschanged', done, { once: true })
    setTimeout(done, 1500)
  })
}

const FEMALE = /female|zira|hazel|susan|samantha|karen|moira|tessa|victoria|serena|fiona|aria|jenny|libby|sonia|emma|catherine|kate|amy|joanna|linda|heather/i
const MALE = /\bmale\b|david|mark|daniel|george|alex|fred|oliver|ryan|guy|thomas|james|richard|arthur|brian|eric|roger/i

/** Picks the browser voice that best matches a preset (language first, then gender). */
export function pickSpeechVoice(voices: SpeechSynthesisVoice[], preset: VoicePreset, settings: Settings) {
  if (settings.speechVoiceURI) {
    const chosen = voices.find((v) => v.voiceURI === settings.speechVoiceURI)
    if (chosen) return chosen
  }
  const lang = preset.speechLang.toLowerCase()
  const family = lang.slice(0, 2)
  const pool = voices.filter((v) => v.lang.toLowerCase().replace('_', '-') === lang)
  const fallbackPool = voices.filter((v) => v.lang.toLowerCase().startsWith(family))
  const candidates = pool.length ? pool : fallbackPool.length ? fallbackPool : voices
  const wanted = preset.gender === 'female' ? FEMALE : MALE
  const unwanted = preset.gender === 'female' ? MALE : FEMALE
  return (
    candidates.find((v) => wanted.test(v.name) && !unwanted.test(v.name)) ??
    candidates.find((v) => !unwanted.test(v.name)) ??
    candidates[0]
  )
}
