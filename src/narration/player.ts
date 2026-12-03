import { create } from 'zustand'
import type { Card, VoicePresetName } from '../types'
import { useLibrary, findCard } from '../store/library'
import { useSettings } from '../store/settings'
import { toast } from '../store/ui'
import { kokoro } from './kokoro'
import { buildPlan, type NarrationPlan } from './modes'
import { findCachedNarration, generateSegment } from './service'
import { encodeWav } from './audio'
import { loadSpeechVoices, pickSpeechVoice, speechSupported } from './speech'
import { getVoice } from './voices'
import type { AudioRecord } from '../lib/db'

export type PlayerStatus = 'idle' | 'loading' | 'playing' | 'paused'
export type RepeatMode = 'off' | 'one' | 'all'

export interface QueueItem {
  cardId: string
  /** Ephemeral card (e.g. voice preview) that is not stored in the library. */
  card?: Card
}

interface PlayerState {
  status: PlayerStatus
  queue: QueueItem[]
  index: number
  progress: number
  elapsed: number
  duration: number
  engine: 'kokoro' | 'kokoro-stream' | 'speech' | null
  voice: VoicePresetName | ''
  title: string
  subtitle: string
  image: string
  repeat: RepeatMode
  playQueue: (items: QueueItem[], start?: number) => void
  playCards: (cardIds: string[], start?: number) => void
  preview: (voice: VoicePresetName, text?: string) => void
  toggle: () => void
  pause: () => void
  resume: () => void
  stop: () => void
  next: () => void
  prev: () => void
  replay: () => void
  seek: (fraction: number) => void
  cycleRepeat: () => void
}

interface SpeechContext {
  plan: NarrationPlan
  voices: SpeechSynthesisVoice[]
  seg: number
  offsets: number[]
  total: number
  current: SpeechSynthesisUtterance | null
  timer?: ReturnType<typeof setTimeout>
  paused: boolean
}

const audio = new Audio()
audio.preload = 'auto'
audio.setAttribute('playsinline', '')
let audioUrl = ''
let runId = 0
let speechCtx: SpeechContext | null = null
let streamPosition: { index: number; count: number; elapsed: number } | null = null

const SILENT_WAV = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAESsAACJWAAACABAAZGF0YQAAAAA='

/** Must run inside a user gesture so mobile browsers allow later async playback. */
function unlockAudio() {
  if (audio.src) return
  audio.src = SILENT_WAV
  audio.play().catch(() => undefined)
  if (speechSupported()) speechSynthesis.speak(new SpeechSynthesisUtterance(''))
}

const lookup = (item: QueueItem) => item.card ?? findCard(useLibrary.getState().sets, item.cardId)?.card

export const usePlayer = create<PlayerState>((set, get) => {
  const stopOutputs = () => {
    set({ engine: null })
    audio.pause()
    audio.onended = null
    streamPosition = null
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl)
      audioUrl = ''
    }
    if (speechCtx) {
      clearTimeout(speechCtx.timer)
      speechCtx.current = null
      speechCtx = null
    }
    if (speechSupported()) speechSynthesis.cancel()
  }

  const finish = () => {
    runId++
    stopOutputs()
    set({ status: 'idle', queue: [], index: 0, progress: 0, elapsed: 0, duration: 0, title: '', subtitle: '', image: '', voice: '' })
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'none'
  }

  const advance = () => {
    const { repeat, index, queue } = get()
    if (repeat === 'one') return void playCurrent()
    if (index < queue.length - 1) {
      set({ index: index + 1 })
      return void playCurrent()
    }
    if (repeat === 'all' && queue.length) {
      set({ index: 0 })
      return void playCurrent()
    }
    finish()
  }

  const onEnded = (run: number, item: QueueItem) => {
    if (run !== runId) return
    if (!item.card) useLibrary.getState().markPlayed(item.cardId)
    set({ progress: 1 })
    advance()
  }

  const speakSegment = (ctx: SpeechContext, run: number, item: QueueItem) => {
    if (run !== runId || speechCtx !== ctx) return
    if (ctx.seg >= ctx.plan.segments.length) return onEnded(run, item)
    const seg = ctx.plan.segments[ctx.seg]
    const preset = getVoice(seg.voice)
    const settings = useSettings.getState().settings
    const u = new SpeechSynthesisUtterance(seg.text)
    const voice = pickSpeechVoice(ctx.voices, preset, settings)
    if (voice) u.voice = voice
    u.lang = voice?.lang ?? preset.speechLang
    u.rate = seg.rate
    u.pitch = seg.pitch
    u.volume = seg.volume
    const done = () => {
      if (ctx.current !== u || speechCtx !== ctx) return
      ctx.current = null
      set({ progress: Math.min(1, (ctx.offsets[ctx.seg] + seg.text.length) / ctx.total) })
      ctx.seg++
      ctx.timer = setTimeout(() => speakSegment(ctx, run, item), seg.pauseAfter)
    }
    u.onboundary = (e) => {
      if (ctx.current === u) set({ progress: Math.min(1, (ctx.offsets[ctx.seg] + e.charIndex) / ctx.total) })
    }
    u.onend = done
    u.onerror = (e) => {
      if (e.error === 'interrupted' || e.error === 'canceled') return
      done()
    }
    ctx.current = u
    speechSynthesis.speak(u)
  }

  const playSpeech = async (plan: NarrationPlan, run: number, item: QueueItem) => {
    if (!speechSupported()) {
      toast('Speech is not supported in this browser.', 'error')
      return finish()
    }
    const voices = await loadSpeechVoices()
    if (run !== runId) return
    const offsets: number[] = []
    let total = 0
    for (const s of plan.segments) {
      offsets.push(total)
      total += s.text.length
    }
    const ctx: SpeechContext = { plan, voices, seg: 0, offsets, total: Math.max(1, total), current: null, paused: false }
    speechCtx = ctx
    set({ status: 'playing', engine: 'speech' })
    speakSegment(ctx, run, item)
  }

  const playRecord = async (record: AudioRecord, plan: NarrationPlan, run: number, item: QueueItem) => {
    if (audioUrl) URL.revokeObjectURL(audioUrl)
    audioUrl = URL.createObjectURL(record.blob)
    audio.src = audioUrl
    audio.volume = Math.min(...plan.segments.map((s) => s.volume))
    set({ engine: 'kokoro', duration: record.duration, elapsed: 0 })
    audio.onended = () => onEnded(run, item)
    try {
      await audio.play()
      if (run !== runId) return
      set({ status: 'playing' })
    } catch (e) {
      if (run !== runId) return
      console.warn('Autoplay blocked', e)
      set({ status: 'paused' })
      toast('Tap play to start the narration.')
    }
  }

  const playStream = async (plan: NarrationPlan, run: number, item: QueueItem) => {
    type SegmentResult = { audio: Float32Array; sampleRate: number } | { error: unknown }
    const generate = (index: number): Promise<SegmentResult> =>
      generateSegment(plan.segments[index]).then((result) => result, (error: unknown) => ({ error }))

    const playSegment = async (index: number, pending: Promise<SegmentResult>, elapsed: number) => {
      const result = await pending
      if (run !== runId) return
      if ('error' in result) {
        console.warn('AI narration failed', result.error)
        if (index === 0) {
          toast('AI voice unavailable - using the browser voice instead.', 'error')
          return playSpeech(plan, run, item)
        }
        toast('AI narration stopped because audio generation failed.', 'error')
        return finish()
      }

      const next = index + 1 < plan.segments.length ? generate(index + 1) : null
      if (audioUrl) URL.revokeObjectURL(audioUrl)
      audioUrl = URL.createObjectURL(encodeWav(result.audio, result.sampleRate))
      audio.src = audioUrl
      audio.volume = Math.min(...plan.segments.map((s) => s.volume))
      streamPosition = { index, count: plan.segments.length, elapsed }
      set({ engine: 'kokoro-stream', elapsed, duration: 0 })
      audio.onended = () => {
        if (run !== runId) return
        if (!next) return onEnded(run, item)
        set({ status: 'loading', progress: (index + 1) / plan.segments.length })
        void playSegment(index + 1, next, elapsed + result.audio.length / result.sampleRate)
      }
      try {
        await audio.play()
        if (run === runId) set({ status: 'playing' })
      } catch (e) {
        if (run !== runId) return
        console.warn('Autoplay blocked', e)
        set({ status: 'paused' })
        toast('Tap play to start the narration.')
      }
    }

    await playSegment(0, generate(0), 0)
  }

  const playCurrent = async () => {
    const run = ++runId
    stopOutputs()
    const { queue, index } = get()
    const item = queue[index]
    const card = item && lookup(item)
    if (!card) {
      if (index < queue.length - 1) {
        set({ index: index + 1 })
        return playCurrent()
      }
      return finish()
    }
    const settings = useSettings.getState().settings
    const plan = buildPlan(card, settings)
    const owner = item.card ? undefined : findCard(useLibrary.getState().sets, item.cardId)?.set
    set({
      status: 'loading',
      title: card.name || 'Voice preview',
      subtitle: owner?.name ?? '',
      image: card.thumbnail || card.image || '',
      voice: plan.voice,
      progress: 0,
      elapsed: 0,
      duration: 0,
      engine: null,
    })
    updateMediaSession(card, plan.voice, owner?.name)

    let record: AudioRecord | undefined
    if (settings.engine !== 'speech') {
      try {
        record = await findCachedNarration(card, settings)
      } catch (e) {
        if (run !== runId) return
        console.warn('Unable to read cached narration', e)
        toast('Could not read the audio cache; playing without cached audio.', 'error')
      }
    }
    if (run !== runId) return
    if (record) await playRecord(record, plan, run, item)
    else if (settings.engine !== 'speech' && kokoro.supported && (settings.engine === 'kokoro' || kokoro.downloaded)) await playStream(plan, run, item)
    else await playSpeech(plan, run, item)
  }

  audio.ontimeupdate = () => {
    if (get().engine === 'kokoro-stream' && streamPosition && audio.duration && isFinite(audio.duration)) {
      set({
        progress: (streamPosition.index + audio.currentTime / audio.duration) / streamPosition.count,
        elapsed: streamPosition.elapsed + audio.currentTime,
      })
      return
    }
    if (get().engine !== 'kokoro' || !audio.duration || !isFinite(audio.duration)) return
    set({ progress: audio.currentTime / audio.duration, elapsed: audio.currentTime, duration: audio.duration })
  }
  audio.onpause = () => {
    if ((get().engine === 'kokoro' || get().engine === 'kokoro-stream') && get().status === 'playing' && !audio.ended) set({ status: 'paused' })
  }
  audio.onplay = () => {
    if ((get().engine === 'kokoro' || get().engine === 'kokoro-stream') && get().status === 'paused') set({ status: 'playing' })
  }

  setupMediaSession(() => get())

  return {
    status: 'idle',
    queue: [],
    index: 0,
    progress: 0,
    elapsed: 0,
    duration: 0,
    engine: null,
    voice: '',
    title: '',
    subtitle: '',
    image: '',
    repeat: 'off',

    playQueue: (items, start = 0) => {
      if (!items.length) return
      unlockAudio()
      set({ queue: items, index: Math.min(start, items.length - 1) })
      void playCurrent()
    },

    playCards: (cardIds, start = 0) => get().playQueue(cardIds.map((cardId) => ({ cardId })), start),

    preview: (voice, text = 'When the sky darkened, even kings fell silent.') => {
      const card: Card = {
        id: 'preview',
        name: '',
        flavorText: text,
        image: '',
        tags: [],
        voicePreset: voice,
        favorite: false,
        plays: 0,
        createdAt: '',
        updatedAt: '',
      }
      get().playQueue([{ cardId: 'preview', card }])
    },

    toggle: () => {
      const { status } = get()
      if (status === 'playing') get().pause()
      else if (status === 'paused') get().resume()
    },

    pause: () => {
      const { engine, status } = get()
      if (status !== 'playing') return
      if (engine === 'kokoro' || engine === 'kokoro-stream') audio.pause()
      else if (speechCtx) {
        clearTimeout(speechCtx.timer)
        speechCtx.current = null
        speechCtx.paused = true
        speechSynthesis.cancel()
      }
      set({ status: 'paused' })
    },

    resume: () => {
      const { engine, status, queue, index } = get()
      if (status !== 'paused') return
      unlockAudio()
      if (engine === 'kokoro' || engine === 'kokoro-stream') {
        void audio.play().catch((e: unknown) => {
          console.warn('Could not resume narration', e)
          toast('Could not resume narration. Tap play to try again.', 'error')
        })
      } else if (speechCtx) {
        speechCtx.paused = false
        set({ status: 'playing' })
        speakSegment(speechCtx, runId, queue[index])
      }
    },

    stop: finish,

    next: () => {
      const { index, queue, repeat } = get()
      if (index < queue.length - 1) set({ index: index + 1 })
      else if (repeat === 'all') set({ index: 0 })
      else return finish()
      unlockAudio()
      void playCurrent()
    },

    prev: () => {
      const { index, elapsed, progress, engine } = get()
      const restart = engine === 'kokoro' || engine === 'kokoro-stream' ? elapsed > 3 : progress > 0.15
      if (!restart && index > 0) set({ index: index - 1 })
      unlockAudio()
      void playCurrent()
    },

    replay: () => {
      unlockAudio()
      void playCurrent()
    },

    seek: (fraction) => {
      if (get().engine === 'kokoro' && audio.duration) audio.currentTime = Math.max(0, Math.min(1, fraction)) * audio.duration
    },

    cycleRepeat: () => set((s) => ({ repeat: s.repeat === 'off' ? 'all' : s.repeat === 'all' ? 'one' : 'off' })),
  }
})

function updateMediaSession(card: Card, voice: string, setName?: string) {
  if (!('mediaSession' in navigator)) return
  const artwork = card.image && card.image.startsWith('data:') ? [{ src: card.image, sizes: '512x512' }] : []
  navigator.mediaSession.metadata = new MediaMetadata({ title: card.name || 'Voice preview', artist: voice, album: setName ?? 'Card Flavor Narrator', artwork })
}

function setupMediaSession(get: () => PlayerState) {
  if (!('mediaSession' in navigator)) return
  const ms = navigator.mediaSession
  const handlers: [MediaSessionAction, () => void][] = [
    ['play', () => get().resume()],
    ['pause', () => get().pause()],
    ['previoustrack', () => get().prev()],
    ['nexttrack', () => get().next()],
    ['stop', () => get().stop()],
  ]
  for (const [action, fn] of handlers) {
    try {
      ms.setActionHandler(action, fn)
    } catch {
      /* action unsupported */
    }
  }
}

usePlayer.subscribe((s) => {
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = s.status === 'playing' ? 'playing' : s.status === 'paused' ? 'paused' : 'none'
})
