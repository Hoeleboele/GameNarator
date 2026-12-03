import { create } from 'zustand'
import type { Settings } from '../types'

const KEY = 'cfn.settings'

export const DEFAULT_SETTINGS: Settings = {
  engine: 'auto',
  defaultVoice: 'Fantasy Narrator',
  defaultMode: 'standard',
  rate: 1,
  pitch: 1,
  volume: 1,
  pauseMs: 700,
  speechVoiceURI: '',
  theme: 'dark',
  highContrast: false,
  textScale: 100,
}

function load(): Settings {
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }
  } catch {
    return DEFAULT_SETTINGS
  }
}

export function applyAppearance(s: Settings) {
  const el = document.documentElement
  const dark = s.theme === 'dark' || (s.theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  el.classList.toggle('dark', dark)
  el.classList.toggle('hc', s.highContrast)
  el.style.fontSize = `${s.textScale}%`
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0f0b17' : '#f6efe0')
}

interface SettingsState {
  settings: Settings
  update: (patch: Partial<Settings>) => void
  reset: () => void
}

export const useSettings = create<SettingsState>((set, get) => ({
  settings: load(),
  update: (patch) => {
    const settings = { ...get().settings, ...patch }
    localStorage.setItem(KEY, JSON.stringify(settings))
    set({ settings })
    applyAppearance(settings)
  },
  reset: () => {
    localStorage.setItem(KEY, JSON.stringify(DEFAULT_SETTINGS))
    set({ settings: DEFAULT_SETTINGS })
    applyAppearance(DEFAULT_SETTINGS)
  },
}))

matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyAppearance(useSettings.getState().settings))

const HISTORY_KEY = 'cfn.searchHistory'

export const searchHistory = {
  get(): string[] {
    try {
      return JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]')
    } catch {
      return []
    }
  },
  add(q: string) {
    const term = q.trim()
    if (term.length < 2) return
    const next = [term, ...this.get().filter((h) => h.toLowerCase() !== term.toLowerCase())].slice(0, 10)
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next))
  },
  clear() {
    localStorage.removeItem(HISTORY_KEY)
  },
}
