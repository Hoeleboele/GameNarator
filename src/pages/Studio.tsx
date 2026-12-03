import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlertCircle, CheckCircle2, Clock, Download, Loader2, Pause, Play, Trash2, Wand2 } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import type { Card, NarrationModeId, VoicePresetName } from '../types'
import { allCards, useLibrary } from '../store/library'
import { useSettings } from '../store/settings'
import { confirmAction, toast } from '../store/ui'
import { usePlayer } from '../narration/player'
import { kokoro } from '../narration/kokoro'
import { ensureNarration } from '../narration/service'
import { MODES } from '../narration/modes'
import { VOICE_PRESETS } from '../narration/voices'
import { clearAudio, deleteAudio, listAudio, type AudioRecord } from '../lib/db'
import { downloadBlob, formatBytes, formatDuration, safeFilename } from '../lib/util'
import { useDocumentTitle, useKokoro } from '../hooks'
import { EmptyState, PageHeader } from '../components/ui'
import { KokoroPanel } from '../components/KokoroPanel'

type Format = 'wav' | 'mp3'
interface Job {
  id: string
  card: Card
  status: 'waiting' | 'working' | 'done' | 'error'
  error?: string
}

async function exportRecord(rec: AudioRecord, format: Format) {
  let blob = rec.blob
  if (format === 'mp3') {
    const { wavToMp3 } = await import('../narration/mp3')
    blob = await wavToMp3(blob)
  }
  downloadBlob(blob, `${safeFilename(rec.cardName)}.${format}`)
}

export default function Studio() {
  useDocumentTitle('Narration Studio')
  const [params] = useSearchParams()
  const sets = useLibrary((s) => s.sets)
  const settings = useSettings((s) => s.settings)
  const k = useKokoro()

  const [setId, setSetId] = useState(() => sets.find((s) => s.cards.some((c) => c.id === params.get('card')))?.id ?? sets[0]?.id ?? '')
  const [selected, setSelected] = useState<Set<string>>(() => new Set(params.get('card') ? [params.get('card')!] : []))
  const [voice, setVoice] = useState<'' | VoicePresetName>('')
  const [mode, setMode] = useState<'' | NarrationModeId>('')
  const [format, setFormat] = useState<Format>('wav')
  const [jobs, setJobs] = useState<Job[]>([])
  const [running, setRunning] = useState(false)
  const [records, setRecords] = useState<AudioRecord[]>([])
  const [playingKey, setPlayingKey] = useState('')
  const cancel = useRef(false)
  const audio = useRef<HTMLAudioElement | null>(null)

  const set = sets.find((s) => s.id === setId)
  const refresh = useCallback(() => listAudio().then((r) => setRecords(r.sort((a, b) => b.createdAt.localeCompare(a.createdAt)))), [])
  useEffect(() => void refresh(), [refresh])
  useEffect(
    () => () => {
      audio.current?.pause()
    },
    [],
  )

  const variant = useCallback(
    (card: Card): Card => ({ ...card, voicePreset: voice || card.voicePreset, narration: mode ? { ...card.narration, mode } : card.narration }),
    [voice, mode],
  )
  const cardById = useMemo(() => new Map(allCards(sets).map((c) => [c.card.id, c.card])), [sets])
  const chosen = set?.cards.filter((c) => selected.has(c.id)) ?? []

  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s)
      n.has(id) ? n.delete(id) : n.add(id)
      return n
    })

  const preview = () => {
    const card = chosen[0] ?? set?.cards[0]
    if (!card) return toast('Select a card to preview.')
    usePlayer.getState().playQueue([{ cardId: card.id, card: variant(card) }])
  }

  const generate = async () => {
    if (!chosen.length) return toast('Select at least one card.')
    if (!kokoro.supported) return toast('This browser cannot generate audio files.', 'error')
    if (!kokoro.downloaded && !(await confirmAction({ title: 'Download AI voice?', message: 'Audio generation uses the free Kokoro voice (about 90 MB, downloaded once).', confirmLabel: 'Download & generate' }))) return
    cancel.current = false
    setRunning(true)
    const batch: Job[] = chosen.map((card) => ({ id: `${card.id}-${Date.now()}`, card: variant(card), status: 'waiting' }))
    setJobs((j) => [...batch, ...j].slice(0, 40))
    const patch = (id: string, p: Partial<Job>) => setJobs((all) => all.map((j) => (j.id === id ? { ...j, ...p } : j)))
    for (const job of batch) {
      if (cancel.current) {
        patch(job.id, { status: 'error', error: 'Cancelled' })
        continue
      }
      patch(job.id, { status: 'working' })
      try {
        await ensureNarration(job.card, settings)
        patch(job.id, { status: 'done' })
        await refresh()
      } catch (e) {
        patch(job.id, { status: 'error', error: e instanceof Error ? e.message : 'Failed' })
      }
    }
    setRunning(false)
  }

  const play = (rec: AudioRecord) => {
    usePlayer.getState().stop()
    if (playingKey === rec.key) {
      audio.current?.pause()
      return setPlayingKey('')
    }
    audio.current?.pause()
    const a = new Audio(URL.createObjectURL(rec.blob))
    a.onended = () => setPlayingKey('')
    audio.current = a
    setPlayingKey(rec.key)
    void a.play().catch(() => setPlayingKey(''))
  }

  const download = async (rec: AudioRecord) => {
    try {
      await exportRecord(rec, format)
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not export audio', 'error')
    }
  }

  const totalSize = records.reduce((n, r) => n + r.size, 0)
  const doneJobs = jobs.filter((j) => j.status === 'done').length

  return (
    <>
      <PageHeader title="Narration Studio" subtitle="Generate, cache and download narration audio. To listen without saving files, select AI voice in Settings and play cards or a set." />
      {!k.downloaded && k.supported && (
        <div className="mb-5">
          <KokoroPanel />
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="panel flex flex-col gap-4 p-4" aria-label="Create narration">
          <h2 className="font-display text-lg font-bold">1. Choose cards</h2>
          {sets.length ? (
            <>
              <div>
                <label htmlFor="studio-set" className="label">
                  Set
                </label>
                <select
                  id="studio-set"
                  className="input"
                  value={setId}
                  onChange={(e) => {
                    setSetId(e.target.value)
                    setSelected(new Set())
                  }}
                >
                  {sets.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.cards.length})
                    </option>
                  ))}
                </select>
              </div>
              {set && set.cards.length > 0 ? (
                <fieldset>
                  <legend className="mb-1 flex w-full items-center justify-between text-sm font-semibold text-muted">
                    <span>Cards ({chosen.length} selected)</span>
                    <button type="button" className="min-h-11 px-2 text-accent underline" onClick={() => setSelected(chosen.length === set.cards.length ? new Set() : new Set(set.cards.map((c) => c.id)))}>
                      {chosen.length === set.cards.length ? 'Clear' : 'Select all'}
                    </button>
                  </legend>
                  <div className="max-h-64 overflow-y-auto rounded-xl border border-line">
                    {set.cards.map((c) => (
                      <label key={c.id} className="flex min-h-12 cursor-pointer items-center gap-3 border-b border-line px-3 last:border-0 hover:bg-surface2">
                        <input type="checkbox" className="size-5 accent-[var(--gold)]" checked={selected.has(c.id)} onChange={() => toggle(c.id)} />
                        <span className="truncate">{c.name || 'Untitled'}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              ) : (
                <p className="text-sm text-muted">This set has no cards.</p>
              )}
            </>
          ) : (
            <p className="text-sm text-muted">Create a set and some cards first.</p>
          )}

          <h2 className="font-display text-lg font-bold">2. Voice & style</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="studio-voice" className="label">
                Voice
              </label>
              <select id="studio-voice" className="input" value={voice} onChange={(e) => setVoice(e.target.value as VoicePresetName)}>
                <option value="">Each card's own voice</option>
                {VOICE_PRESETS.map((v) => (
                  <option key={v.name}>{v.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="studio-mode" className="label">
                Style
              </label>
              <select id="studio-mode" className="input" value={mode} onChange={(e) => setMode(e.target.value as NarrationModeId)}>
                <option value="">Card / default style</option>
                {MODES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <h2 className="font-display text-lg font-bold">3. Generate</h2>
          <div className="grid grid-cols-2 gap-2">
            <button className="btn-ghost" onClick={preview} disabled={!set?.cards.length}>
              <Play size={18} /> Preview
            </button>
            {running ? (
              <button className="btn-danger" onClick={() => (cancel.current = true)}>
                Stop queue
              </button>
            ) : (
              <button className="btn-gold" onClick={() => void generate()} disabled={!chosen.length}>
                <Wand2 size={18} /> Generate audio
              </button>
            )}
          </div>
          {!k.supported && <p className="text-sm text-danger">This browser cannot run the AI voice, so audio files cannot be generated. Browser speech can still be played live.</p>}

          {jobs.length > 0 && (
            <div aria-live="polite">
              <p className="mb-1 text-sm font-semibold text-muted">
                Queue · {doneJobs}/{jobs.length} done
              </p>
              <ul className="flex flex-col gap-1">
                {jobs.map((j) => (
                  <li key={j.id} className="flex min-h-11 items-center gap-2 rounded-lg bg-surface2 px-3 text-sm">
                    {j.status === 'working' ? <Loader2 size={16} className="animate-spin text-gold" /> : j.status === 'done' ? <CheckCircle2 size={16} className="text-gold" /> : j.status === 'error' ? <AlertCircle size={16} className="text-danger" /> : <Clock size={16} className="text-muted" />}
                    <span className="flex-1 truncate">{j.card.name}</span>
                    <span className="text-xs text-muted">{j.status === 'error' ? j.error : j.status === 'working' && k.status === 'loading' ? `Downloading ${Math.round(k.progress * 100)}%` : j.status}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className="panel flex flex-col gap-3 p-4" aria-label="Saved narrations">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold">Saved narrations</h2>
            <div className="flex items-center gap-2">
              <label htmlFor="format" className="sr-only">
                Download format
              </label>
              <select id="format" className="input min-h-11 w-auto py-2" value={format} onChange={(e) => setFormat(e.target.value as Format)}>
                <option value="wav">WAV</option>
                <option value="mp3">MP3</option>
              </select>
            </div>
          </div>
          {records.length ? (
            <>
              <p className="text-xs text-muted">
                {records.length} cached · {formatBytes(totalSize)} · available offline
              </p>
              <ul className="flex flex-col gap-2">
                {records.map((r) => (
                  <li key={r.key} className="flex items-center gap-1 rounded-xl border border-line bg-surface2/50 p-1.5">
                    <button className="icon-btn bg-gold/15 text-gold" aria-label={`${playingKey === r.key ? 'Pause' : 'Play'} ${r.cardName}`} onClick={() => play(r)}>
                      {playingKey === r.key ? <Pause size={20} /> : <Play size={20} />}
                    </button>
                    <div className="min-w-0 flex-1 px-1">
                      <p className="truncate font-semibold">{cardById.get(r.cardId)?.name ?? r.cardName}</p>
                      <p className="truncate text-xs text-muted">
                        {r.voice} · {MODES.find((m) => m.id === r.mode)?.label} · {formatDuration(r.duration)} · {formatBytes(r.size)}
                      </p>
                    </div>
                    <button className="icon-btn" aria-label={`Download ${r.cardName} as ${format.toUpperCase()}`} onClick={() => void download(r)}>
                      <Download size={20} />
                    </button>
                    <button
                      className="icon-btn text-danger"
                      aria-label={`Delete cached audio for ${r.cardName}`}
                      onClick={async () => {
                        await deleteAudio(r.key)
                        void refresh()
                      }}
                    >
                      <Trash2 size={20} />
                    </button>
                  </li>
                ))}
              </ul>
              <button
                className="btn-danger"
                onClick={async () => {
                  if (await confirmAction({ title: 'Clear all cached audio?', message: 'Live playback remains available; generate audio again here to save files.', confirmLabel: 'Clear', danger: true })) {
                    await clearAudio()
                    void refresh()
                  }
                }}
              >
                <Trash2 size={18} /> Clear cache
              </button>
            </>
          ) : (
            <EmptyState icon={<Wand2 size={32} />} title="Nothing generated yet" message="Generated narrations are saved on this device for instant, offline replay." />
          )}
        </section>
      </div>
    </>
  )
}
