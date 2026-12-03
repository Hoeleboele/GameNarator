import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ChevronLeft, ImagePlus, Play, Save, Square, Trash2 } from 'lucide-react'
import type { Card, CardNarration, VoicePresetName } from '../types'
import { findCard, useLibrary } from '../store/library'
import { useSettings } from '../store/settings'
import { toast } from '../store/ui'
import { usePlayer } from '../narration/player'
import { MODES } from '../narration/modes'
import { VOICE_PRESETS } from '../narration/voices'
import { useDocumentTitle } from '../hooks'
import { processArtwork } from '../lib/image'
import { newCard } from '../lib/util'
import { CardView, NarrationControls } from '../components/CardParts'
import { SliderField, TagInput } from '../components/ui'
import { VoicePicker } from '../components/VoicePicker'

interface Form {
  name: string
  flavorText: string
  voicePreset: VoicePresetName
  image: string
  thumbnail?: string
  tags: string[]
  narration: CardNarration
}

export default function CardEdit() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const sets = useLibrary((s) => s.sets)
  const settings = useSettings((s) => s.settings)
  const existing = id ? findCard(sets, id) : undefined
  const isNew = !id
  useDocumentTitle(isNew ? 'New card' : 'Edit card')

  const [form, setForm] = useState<Form | null>(null)
  const [setId, setSetId] = useState('')
  const [busy, setBusy] = useState(false)
  const [showVoices, setShowVoices] = useState(false)
  const area = useRef<HTMLTextAreaElement>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  const previewing = usePlayer((s) => s.status !== 'idle' && s.queue[0]?.cardId === 'preview')

  useEffect(() => {
    if (form) return
    if (isNew) {
      const preferred = params.get('set')
      setSetId(sets.find((s) => s.id === preferred)?.id ?? sets[0]?.id ?? '')
      setForm({ name: '', flavorText: '', voicePreset: settings.defaultVoice, image: '', tags: [], narration: {} })
    } else if (existing) {
      const c = existing.card
      setSetId(existing.set.id)
      setForm({ name: c.name, flavorText: c.flavorText, voicePreset: c.voicePreset, image: c.image, thumbnail: c.thumbnail, tags: c.tags, narration: c.narration ?? {} })
    }
  }, [form, isNew, existing, sets, params, settings.defaultVoice])

  useLayoutEffect(() => {
    const el = area.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight + 2}px`
  }, [form?.flavorText, form === null])

  useEffect(() => {
    if (isNew && form) nameRef.current?.focus({ preventScroll: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form === null])

  useEffect(
    () => () => {
      // Stop a voice preview when leaving the editor.
      const q = usePlayer.getState().queue[0]
      if (q?.cardId === 'edit-preview' || q?.cardId === 'preview') usePlayer.getState().stop()
    },
    [],
  )

  if (!isNew && !existing && !form) return <Navigate to="/cards" replace />
  if (!form) return null

  const update = (p: Partial<Form>) => setForm((f) => (f ? { ...f, ...p } : f))
  const narration = (p: Partial<CardNarration>) => update({ narration: { ...form.narration, ...p } })

  const cleanNarration = (): CardNarration | undefined => {
    const n = form.narration
    return n.mode || n.rate !== undefined || n.pitch !== undefined ? n : undefined
  }

  const previewCard: Card = newCard({
    id: 'edit-preview',
    name: form.name,
    flavorText: form.flavorText,
    image: form.image,
    tags: form.tags,
    voicePreset: form.voicePreset,
    narration: cleanNarration(),
  })

  const onFile = async (file?: File) => {
    if (!file) return
    try {
      const art = await processArtwork(file)
      update(art)
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not load the image', 'error')
    }
  }

  const save = () => {
    if (!form.name.trim() && !form.flavorText.trim()) {
      toast('Give the card a name or some flavor text.', 'error')
      nameRef.current?.focus()
      return
    }
    setBusy(true)
    const data = { ...form, name: form.name.trim(), flavorText: form.flavorText.trim(), narration: cleanNarration() }
    const lib = useLibrary.getState()
    if (isNew) {
      const target = setId || lib.addSet('My Cards').id
      const card = lib.addCard(target, data)
      toast('Card created', 'success')
      navigate(card ? `/cards/${card.id}` : '/cards', { replace: true })
    } else {
      lib.updateCard(id!, data)
      if (existing && setId && setId !== existing.set.id) lib.moveCard(id!, setId)
      toast('Card saved', 'success')
      navigate(`/cards/${id}`, { replace: true })
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
    >
      <Link to={isNew ? '/cards' : `/cards/${id}`} className="mb-3 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-muted hover:text-ink">
        <ChevronLeft size={18} /> Cancel
      </Link>
      <h1 className="h-display gold-text mb-5 text-2xl sm:text-3xl">{isNew ? 'Create card' : 'Edit card'}</h1>

      <div className="grid gap-8 lg:grid-cols-[1fr_minmax(0,22rem)]">
        <div className="flex flex-col gap-5">
          <div>
            <label htmlFor="card-name" className="label">
              Card name
            </label>
            <input id="card-name" ref={nameRef} className="input text-lg" value={form.name} maxLength={80} placeholder="The Ancient Dragon" autoComplete="off" onChange={(e) => update({ name: e.target.value })} />
          </div>

          <div>
            <label htmlFor="card-flavor" className="label">
              Flavor text
            </label>
            <textarea
              id="card-flavor"
              ref={area}
              rows={3}
              className="input min-h-28 resize-none overflow-hidden font-flavor text-xl italic leading-snug"
              value={form.flavorText}
              maxLength={1000}
              placeholder="When the sky darkened, even kings fell silent."
              onChange={(e) => update({ flavorText: e.target.value })}
            />
          </div>

          <div>
            <label htmlFor="card-voice" className="label">
              Narrator voice
            </label>
            <div className="flex gap-2">
              <select id="card-voice" className="input flex-1" value={form.voicePreset} onChange={(e) => update({ voicePreset: e.target.value as VoicePresetName })}>
                {VOICE_PRESETS.map((v) => (
                  <option key={v.name} value={v.name}>
                    {v.name} - {v.language}
                  </option>
                ))}
              </select>
              <button type="button" className="btn-ghost min-h-12 px-4" aria-label={previewing ? 'Stop voice preview' : 'Preview voice'} onClick={() => (previewing ? usePlayer.getState().stop() : usePlayer.getState().preview(form.voicePreset, form.flavorText.trim() || undefined))}>
                {previewing ? <Square size={18} /> : <Play size={18} />}
                <span className="hidden sm:inline">Preview</span>
              </button>
            </div>
            <button type="button" className="mt-2 min-h-11 text-sm font-medium text-accent underline" aria-expanded={showVoices} onClick={() => setShowVoices((v) => !v)}>
              {showVoices ? 'Hide' : 'Compare all voices'}
            </button>
            {showVoices && (
              <div className="mt-2">
                <VoicePicker value={form.voicePreset} onChange={(v) => update({ voicePreset: v })} />
              </div>
            )}
          </div>

          <div>
            <span className="label">Card artwork (optional)</span>
            {form.image ? (
              <div className="flex items-center gap-3">
                <img src={form.thumbnail || form.image} alt="Artwork preview" className="size-24 rounded-xl border border-line object-cover" />
                <div className="flex flex-col gap-2">
                  <label className="btn-ghost cursor-pointer">
                    Replace
                    <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => void onFile(e.target.files?.[0])} />
                  </label>
                  <button type="button" className="btn-danger" onClick={() => update({ image: '', thumbnail: undefined })}>
                    <Trash2 size={16} /> Remove
                  </button>
                </div>
              </div>
            ) : (
              <label className="flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line bg-surface text-muted transition hover:border-gold hover:text-ink focus-within:outline-3 focus-within:outline-accent">
                <ImagePlus size={28} />
                <span className="text-sm font-medium">Tap to upload JPG, PNG or WEBP</span>
                <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => void onFile(e.target.files?.[0])} />
              </label>
            )}
          </div>

          <div>
            <span className="label">Tags</span>
            <TagInput tags={form.tags} onChange={(tags) => update({ tags })} />
          </div>

          {sets.length > 0 && (
            <div>
              <label htmlFor="card-set" className="label">
                Set
              </label>
              <select id="card-set" className="input" value={setId} onChange={(e) => setSetId(e.target.value)}>
                {sets.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <details className="panel p-4">
            <summary className="min-h-11 cursor-pointer py-2 font-semibold">Narration settings for this card</summary>
            <div className="mt-2 flex flex-col gap-3">
              <div>
                <label htmlFor="card-mode" className="label">
                  Narration style
                </label>
                <select id="card-mode" className="input" value={form.narration.mode ?? ''} onChange={(e) => narration({ mode: (e.target.value || undefined) as never })}>
                  <option value="">Default ({MODES.find((m) => m.id === settings.defaultMode)?.label})</option>
                  {MODES.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label} - {m.description}
                    </option>
                  ))}
                </select>
              </div>
              <SliderField label="Speech rate" min={0.5} max={1.6} step={0.05} value={form.narration.rate ?? settings.rate} onChange={(rate) => narration({ rate })} format={(v) => `${v.toFixed(2)}x`} />
              <SliderField label="Pitch (browser voice only)" min={0.5} max={1.5} step={0.05} value={form.narration.pitch ?? settings.pitch} onChange={(pitch) => narration({ pitch })} format={(v) => v.toFixed(2)} />
              <button type="button" className="btn-ghost self-start" onClick={() => update({ narration: {} })}>
                Reset to defaults
              </button>
            </div>
          </details>
        </div>

        <aside className="lg:sticky lg:top-2 lg:self-start" aria-label="Live card preview">
          <h2 className="label">Live preview</h2>
          <CardView card={form} controls={<NarrationControls card={previewCard} ephemeral />} />
        </aside>
      </div>

      <div className="sticky bottom-0 z-10 -mx-4 mt-6 border-t border-line bg-bg/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <button type="submit" className="btn-gold w-full text-base" disabled={busy}>
          <Save size={20} /> {isNew ? 'Create card' : 'Save changes'}
        </button>
      </div>
    </form>
  )
}
