import { useEffect } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, CopyPlus, Download, Heart, Music, Pencil, Share2, Trash2 } from 'lucide-react'
import { findCard, useLibrary } from '../store/library'
import { confirmAction, toast } from '../store/ui'
import { useDocumentTitle, useSwipe } from '../hooks'
import { MODES } from '../narration/modes'
import { downloadNarration, shareMenu } from '../lib/actions'
import { timeAgo } from '../lib/util'
import { CardView, NarrationControls } from '../components/CardParts'

export default function CardDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const sets = useLibrary((s) => s.sets)
  const found = findCard(sets, id)
  useDocumentTitle(found?.card.name ?? 'Card')

  useEffect(() => {
    if (id && findCard(useLibrary.getState().sets, id)) useLibrary.getState().markViewed(id)
  }, [id])

  const idx = found ? found.set.cards.findIndex((c) => c.id === found.card.id) : -1
  const prev = found?.set.cards[idx - 1]
  const next = found?.set.cards[idx + 1]
  const swipe = useSwipe(
    () => next && navigate(`/cards/${next.id}`, { replace: true }),
    () => prev && navigate(`/cards/${prev.id}`, { replace: true }),
  )

  if (!found) return <Navigate to="/cards" replace />
  const { card, set } = found
  const lib = useLibrary.getState()

  return (
    <div {...swipe}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <Link to={`/sets/${set.id}`} className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-muted hover:text-ink">
          <ChevronLeft size={18} /> {set.name}
        </Link>
        <div className="flex items-center gap-1">
          <button className="icon-btn border border-line" aria-label="Previous card in set" disabled={!prev} onClick={() => prev && navigate(`/cards/${prev.id}`, { replace: true })}>
            <ChevronLeft size={20} />
          </button>
          <span className="w-14 text-center text-xs tabular-nums text-muted">
            {idx + 1} / {set.cards.length}
          </span>
          <button className="icon-btn border border-line" aria-label="Next card in set" disabled={!next} onClick={() => next && navigate(`/cards/${next.id}`, { replace: true })}>
            <ChevronRight size={20} />
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,24rem)_1fr] lg:items-start">
        <CardView card={card} setName={set.name} controls={<NarrationControls card={card} />} />

        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Link to={`/cards/${card.id}/edit`} className="btn-ghost">
              <Pencil size={18} /> Edit
            </Link>
            <button className="btn-ghost" aria-pressed={card.favorite} onClick={() => lib.toggleFavorite(card.id)}>
              <Heart size={18} className={card.favorite ? 'fill-gold text-gold' : ''} /> {card.favorite ? 'Favorited' : 'Favorite'}
            </button>
            <button
              className="btn-ghost"
              onClick={() => {
                const copy = lib.duplicateCard(card.id)
                toast('Card duplicated', 'success')
                if (copy) navigate(`/cards/${copy.id}`)
              }}
            >
              <CopyPlus size={18} /> Duplicate
            </button>
            <button className="btn-ghost" onClick={() => shareMenu(card.name || 'Card', [{ ...set, cards: [card] }], 'card')}>
              <Share2 size={18} /> Share
            </button>
            <button className="btn-ghost" onClick={() => void downloadNarration(card, 'wav')}>
              <Download size={18} /> WAV
            </button>
            <button className="btn-ghost" onClick={() => void downloadNarration(card, 'mp3')}>
              <Music size={18} /> MP3
            </button>
          </div>

          <div className="panel p-4">
            <label htmlFor="mode" className="label">
              Narration style
            </label>
            <select id="mode" className="input" value={card.narration?.mode ?? ''} onChange={(e) => lib.updateCard(card.id, { narration: { ...card.narration, mode: (e.target.value || undefined) as never } })}>
              <option value="">Default (from settings)</option>
              {MODES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label} - {m.description}
                </option>
              ))}
            </select>
          </div>

          <dl className="panel grid grid-cols-2 gap-3 p-4 text-sm">
            <div>
              <dt className="text-muted">Narrated</dt>
              <dd className="font-semibold">{card.plays ?? 0} times</dd>
            </div>
            <div>
              <dt className="text-muted">Last narrated</dt>
              <dd className="font-semibold">{card.lastPlayedAt ? timeAgo(card.lastPlayedAt) : 'Never'}</dd>
            </div>
            <div>
              <dt className="text-muted">Created</dt>
              <dd className="font-semibold">{new Date(card.createdAt).toLocaleDateString()}</dd>
            </div>
            <div>
              <dt className="text-muted">Modified</dt>
              <dd className="font-semibold">{timeAgo(card.updatedAt)}</dd>
            </div>
          </dl>

          <button
            className="btn-danger"
            onClick={async () => {
              if (await confirmAction({ title: `Delete "${card.name}"?`, message: 'This cannot be undone.', confirmLabel: 'Delete', danger: true })) {
                lib.deleteCard(card.id)
                toast('Card deleted')
                navigate(`/sets/${set.id}`, { replace: true })
              }
            }}
          >
            <Trash2 size={18} /> Delete card
          </button>
          <p className="text-center text-xs text-muted md:hidden">Tip: swipe left or right to browse the set.</p>
        </div>
      </div>
    </div>
  )
}
