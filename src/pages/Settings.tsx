import { useEffect, useState, type ReactNode } from 'react'
import { Database, Download, HardDriveDownload, Play, Smartphone, Trash2, Upload } from 'lucide-react'
import type { EngineChoice, NarrationModeId, ThemeChoice } from '../types'
import { useLibrary, restoreLibrary } from '../store/library'
import { DEFAULT_SETTINGS, useSettings } from '../store/settings'
import { confirmAction, toast } from '../store/ui'
import { usePlayer } from '../narration/player'
import { MODES } from '../narration/modes'
import { loadSpeechVoices, speechSupported } from '../narration/speech'
import { VOICE_PRESETS } from '../narration/voices'
import { clearAudio, listAudio } from '../lib/db'
import { exportJson, importFromFile, pickJsonFile } from '../lib/actions'
import { isStandalone, useInstall } from '../lib/install'
import { parseImport } from '../lib/share'
import { formatBytes } from '../lib/util'
import { useDocumentTitle } from '../hooks'
import { KokoroPanel } from '../components/KokoroPanel'
import { PageHeader, SliderField, Toggle } from '../components/ui'
import { VoicePicker } from '../components/VoicePicker'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="panel flex flex-col gap-3 p-4" aria-label={title}>
      <h2 className="font-display text-lg font-bold">{title}</h2>
      {children}
    </section>
  )
}

const ENGINES: { id: EngineChoice; label: string; description: string }[] = [
  { id: 'auto', label: 'Automatic', description: 'AI voice once downloaded, otherwise the browser voice' },
  { id: 'kokoro', label: 'AI voice (Kokoro)', description: 'Natural voices generated as cards play on this device' },
  { id: 'speech', label: 'Browser voice', description: 'Instant, uses your device\u2019s built-in speech' },
]

export default function Settings() {
  useDocumentTitle('Settings')
  const { settings, update, reset } = useSettings()
  const sets = useLibrary((s) => s.sets)
  const { canInstall, install } = useInstall()
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [cache, setCache] = useState({ count: 0, size: 0 })

  useEffect(() => {
    void loadSpeechVoices().then(setVoices)
    void listAudio().then((r) => setCache({ count: r.length, size: r.reduce((n, x) => n + x.size, 0) }))
  }, [])

  const cards = sets.reduce((n, s) => n + s.cards.length, 0)

  const restore = async () => {
    const file = await pickJsonFile()
    if (!file) return
    try {
      const parsed = parseImport(await file.text())
      const count = parsed.sets.reduce((n, s) => n + s.cards.length, 0)
      if (!(await confirmAction({ title: 'Restore this backup?', message: `This replaces everything in your library with ${parsed.sets.length} sets and ${count} cards from the file.`, confirmLabel: 'Replace library', danger: true }))) return
      await restoreLibrary(parsed.sets)
      if (parsed.settings) update(parsed.settings)
      toast('Backup restored', 'success')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Restore failed', 'error')
    }
  }

  return (
    <>
      <PageHeader title="Settings" subtitle="Everything is stored on this device." />
      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
        <div className="flex flex-col gap-5">
          <Section title="Narration engine">
            <div role="radiogroup" aria-label="Narration engine" className="flex flex-col gap-2">
              {ENGINES.map((e) => (
                <label key={e.id} className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 ${settings.engine === e.id ? 'border-gold bg-gold/10 ring-1 ring-gold' : 'border-line'}`}>
                  <input type="radio" name="engine" className="size-5 accent-[var(--gold)]" checked={settings.engine === e.id} onChange={() => update({ engine: e.id })} />
                  <span>
                    <span className="block font-semibold">{e.label}</span>
                    <span className="block text-sm text-muted">{e.description}</span>
                  </span>
                </label>
              ))}
            </div>
            <KokoroPanel />
            {speechSupported() && voices.length > 0 && (
              <div>
                <label htmlFor="speech-voice" className="label">
                  Browser voice
                </label>
                <select id="speech-voice" className="input" value={settings.speechVoiceURI} onChange={(e) => update({ speechVoiceURI: e.target.value })}>
                  <option value="">Automatic (matches the narrator)</option>
                  {voices.map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI}>
                      {v.name} - {v.lang}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-muted">Pick a system voice to narrate in other languages.</p>
              </div>
            )}
          </Section>

          <Section title="Narration defaults">
            <div>
              <label htmlFor="default-mode" className="label">
                Playback mode
              </label>
              <select id="default-mode" className="input" value={settings.defaultMode} onChange={(e) => update({ defaultMode: e.target.value as NarrationModeId })}>
                {MODES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label} - {m.description}
                  </option>
                ))}
              </select>
            </div>
            <SliderField label="Speech rate" min={0.5} max={1.6} step={0.05} value={settings.rate} onChange={(rate) => update({ rate })} format={(v) => `${v.toFixed(2)}x`} />
            <SliderField label="Pitch (browser voice)" min={0.5} max={1.5} step={0.05} value={settings.pitch} onChange={(pitch) => update({ pitch })} format={(v) => v.toFixed(2)} />
            <SliderField label="Volume" min={0.1} max={1} step={0.05} value={settings.volume} onChange={(volume) => update({ volume })} format={(v) => `${Math.round(v * 100)}%`} />
            <SliderField label="Pause duration" min={0} max={2500} step={100} value={settings.pauseMs} onChange={(pauseMs) => update({ pauseMs })} format={(v) => `${(v / 1000).toFixed(1)}s`} />
            <button className="btn-ghost" onClick={() => usePlayer.getState().playQueue([{ cardId: 'preview', card: { id: 'preview', name: 'The Ancient Dragon', flavorText: 'When the sky darkened, even kings fell silent.', image: '', tags: [], voicePreset: settings.defaultVoice, favorite: false, plays: 0, createdAt: '', updatedAt: '' } }])}>
              <Play size={18} /> Test narration
            </button>
          </Section>

          <Section title="Default voice">
            <p className="text-sm text-muted">Used for new cards. Each card can choose its own voice.</p>
            <VoicePicker name="default-voice" value={settings.defaultVoice} onChange={(defaultVoice) => update({ defaultVoice })} />
          </Section>
        </div>

        <div className="flex flex-col gap-5">
          <Section title="Appearance">
            <div>
              <label htmlFor="theme" className="label">
                Theme
              </label>
              <select id="theme" className="input" value={settings.theme} onChange={(e) => update({ theme: e.target.value as ThemeChoice })}>
                <option value="dark">Dark (Midnight)</option>
                <option value="light">Light (Parchment)</option>
                <option value="system">Match device</option>
              </select>
            </div>
            <Toggle checked={settings.highContrast} onChange={(highContrast) => update({ highContrast })} label="High contrast" description="Stronger borders and text colors" />
            <SliderField label="Text size" min={85} max={150} step={5} value={settings.textScale} onChange={(textScale) => update({ textScale })} format={(v) => `${v}%`} />
          </Section>

          <Section title="Data & backup">
            <p className="text-sm text-muted">
              {sets.length} sets · {cards} cards · {cache.count} cached narrations ({formatBytes(cache.size)})
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              <button className="btn-ghost" onClick={() => exportJson('card-flavor-narrator-collection', 'collection', sets)}>
                <Download size={18} /> Export collection
              </button>
              <button className="btn-ghost" onClick={() => void importFromFile()}>
                <Upload size={18} /> Import collection
              </button>
              <button className="btn-ghost" onClick={() => exportJson('card-flavor-narrator-backup', 'backup', sets, true)}>
                <HardDriveDownload size={18} /> Full backup
              </button>
              <button className="btn-ghost" onClick={() => void restore()}>
                <Database size={18} /> Full restore
              </button>
            </div>
            <button
              className="btn-danger"
              onClick={async () => {
                if (await confirmAction({ title: 'Clear cached audio?', message: 'Live playback remains available; use Narration Studio to save audio again.', confirmLabel: 'Clear', danger: true })) {
                  await clearAudio()
                  setCache({ count: 0, size: 0 })
                  toast('Audio cache cleared', 'success')
                }
              }}
            >
              <Trash2 size={18} /> Clear audio cache
            </button>
            <button
              className="btn-danger"
              onClick={async () => {
                if (await confirmAction({ title: 'Delete everything?', message: 'This removes all sets, cards and cached audio from this device. Export a backup first!', confirmLabel: 'Delete everything', danger: true })) {
                  await restoreLibrary([])
                  await clearAudio()
                  reset()
                  setCache({ count: 0, size: 0 })
                  toast('All data deleted')
                }
              }}
            >
              <Trash2 size={18} /> Delete all data
            </button>
            <button className="btn-ghost" onClick={() => (reset(), toast('Settings reset', 'success'))} disabled={JSON.stringify(settings) === JSON.stringify(DEFAULT_SETTINGS)}>
              Reset settings to default
            </button>
          </Section>

          <Section title="Install & offline">
            <p className="text-sm text-muted">{isStandalone() ? 'Running as an installed app. ' : ''}Install Card Flavor Narrator to use it like a native app, fully offline.</p>
            {canInstall ? (
              <button className="btn-primary" onClick={() => void install()}>
                <Smartphone size={18} /> Install app
              </button>
            ) : (
              <p className="text-sm text-muted">{isStandalone() ? 'Already installed.' : 'Use your browser menu → "Install app" / "Add to Home Screen".'}</p>
            )}
          </Section>

          <p className="px-1 text-center text-xs text-muted">
            Voices: {VOICE_PRESETS.length} presets · AI narration by Kokoro-82M (Apache-2.0), running locally with ONNX Runtime Web.
          </p>
        </div>
      </div>
    </>
  )
}
