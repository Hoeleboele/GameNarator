export type VoicePresetName =
  | 'Fantasy Narrator'
  | 'Male Narrator'
  | 'Female Narrator'
  | 'Wise Sage'
  | 'Dark Villain'
  | 'Noble Hero'
  | 'Ancient Dragon'
  | 'Storyteller'
  | 'Dungeon Master'
  | 'Mysterious Whisper'

export type NarrationModeId =
  | 'standard'
  | 'storytelling'
  | 'dungeon-master'
  | 'epic-fantasy'
  | 'horror'
  | 'character'

export type EngineChoice = 'auto' | 'kokoro' | 'speech'
export type ThemeChoice = 'dark' | 'light' | 'system'

/** Per-card overrides of the global narration settings. */
export interface CardNarration {
  mode?: NarrationModeId
  rate?: number
  pitch?: number
}

export interface Card {
  id: string
  name: string
  flavorText: string
  /** Resized artwork as a data URL. */
  image: string
  thumbnail?: string
  tags: string[]
  voicePreset: VoicePresetName
  narration?: CardNarration
  favorite: boolean
  plays: number
  lastPlayedAt?: string
  lastViewedAt?: string
  createdAt: string
  updatedAt: string
}

export interface CardSet {
  id: string
  name: string
  description: string
  createdAt: string
  updatedAt: string
  cards: Card[]
}

export interface Settings {
  engine: EngineChoice
  defaultVoice: VoicePresetName
  defaultMode: NarrationModeId
  rate: number
  pitch: number
  volume: number
  /** Base pause in ms between the card name and the flavor text. */
  pauseMs: number
  /** Browser voice used by the Web Speech engine; empty = automatic. */
  speechVoiceURI: string
  theme: ThemeChoice
  highContrast: boolean
  textScale: number
}

export interface CardRef {
  setId: string
  cardId: string
}

export interface BackupFile {
  app: 'card-flavor-narrator'
  version: 1
  type: 'backup' | 'collection' | 'set' | 'card'
  exportedAt: string
  sets: CardSet[]
  settings?: Settings
}
