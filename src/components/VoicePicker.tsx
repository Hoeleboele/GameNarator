import { Mic, Play, Square } from 'lucide-react'
import type { VoicePresetName } from '../types'
import { VOICE_PRESETS } from '../narration/voices'
import { usePlayer } from '../narration/player'

/** Radio list of narrator voices with per-voice preview. */
export function VoicePicker({ value, onChange, name = 'voice' }: { value: VoicePresetName; onChange: (v: VoicePresetName) => void; name?: string }) {
  const previewing = usePlayer((s) => (s.queue[s.index]?.cardId === 'preview' && s.status !== 'idle' ? s.queue[s.index].card?.voicePreset : undefined))
  const player = usePlayer.getState

  return (
    <div role="radiogroup" aria-label="Narrator voice" className="grid gap-2 sm:grid-cols-2">
      {VOICE_PRESETS.map((v) => {
        const selected = v.name === value
        const isPreviewing = previewing === v.name
        return (
          <div key={v.name} className={`flex items-center gap-1 rounded-xl border p-1.5 transition ${selected ? 'border-gold bg-gold/10 ring-1 ring-gold' : 'border-line bg-surface'}`}>
            <label className="flex min-h-12 min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-lg px-2">
              <input type="radio" name={name} className="peer sr-only" checked={selected} onChange={() => onChange(v.name)} />
              <span className={`flex size-5 shrink-0 items-center justify-center rounded-full border-2 peer-focus-visible:outline-3 peer-focus-visible:outline-accent ${selected ? 'border-gold' : 'border-muted'}`}>
                {selected && <span className="size-2.5 rounded-full bg-gold" />}
              </span>
              <span className="min-w-0">
                <span className="block truncate font-semibold">{v.name}</span>
                <span className="block truncate text-xs text-muted">
                  {v.language} · {v.kokoroLabel}
                </span>
              </span>
            </label>
            <button
              type="button"
              className="icon-btn border border-line"
              aria-label={isPreviewing ? `Stop preview of ${v.name}` : `Preview ${v.name}`}
              onClick={() => (isPreviewing ? player().stop() : player().preview(v.name))}
            >
              {isPreviewing ? <Square size={16} /> : <Play size={18} />}
            </button>
          </div>
        )
      })}
    </div>
  )
}

export function VoiceBadge({ name }: { name: string }) {
  return (
    <span className="chip">
      <Mic size={12} aria-hidden /> {name}
    </span>
  )
}
