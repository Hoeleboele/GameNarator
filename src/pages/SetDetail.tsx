import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { ChevronLeft, MoreVertical, Play, Plus, Shuffle } from 'lucide-react'
import { useLibrary } from '../store/library'
import { usePlayer } from '../narration/player'
import { useDocumentTitle } from '../hooks'
import { playSet, setMenu } from '../lib/setActions'
import { toast } from '../store/ui'
import { CardRow } from '../components/CardParts'
import { SortableList } from '../components/SortableList'
import { SetFormSheet } from '../components/SetFormSheet'
import { PlayerControls } from '../components/MiniPlayer'
import { EmptyState } from '../components/ui'

export default function SetDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const set = useLibrary((s) => s.sets.find((x) => x.id === id))
  const [editing, setEditing] = useState(false)
  const playing = usePlayer((s) => s.status !== 'idle' && !!set && s.queue.length > 0 && s.queue.every((q) => set.cards.some((c) => c.id === q.cardId)))
  useDocumentTitle(set?.name ?? 'Set')

  if (!set) return <Navigate to="/sets" replace />

  const shuffle = () => {
    if (!set.cards.length) return toast('This set has no cards yet.')
    const ids = set.cards.map((c) => c.id).sort(() => Math.random() - 0.5)
    usePlayer.getState().playCards(ids)
  }

  return (
    <>
      <Link to="/sets" className="mb-3 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-muted hover:text-ink">
        <ChevronLeft size={18} /> All sets
      </Link>

      <header className="panel mb-5 flex flex-col gap-4 p-5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h1 className="h-display gold-text break-words text-2xl sm:text-3xl">{set.name}</h1>
            {set.description && <p className="mt-1 text-muted">{set.description}</p>}
            <p className="mt-1 text-sm text-muted">{set.cards.length} card{set.cards.length === 1 ? '' : 's'}</p>
          </div>
          <button className="icon-btn" aria-label="Set actions" onClick={() => setMenu(set, navigate, () => setEditing(true), () => navigate('/sets', { replace: true }))}>
            <MoreVertical size={22} />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <button className="btn-gold" onClick={() => playSet(set)}>
            <Play size={18} className="fill-current" /> Play all
          </button>
          <button className="btn-ghost" onClick={shuffle}>
            <Shuffle size={18} /> Shuffle
          </button>
          <Link to={`/cards/new?set=${set.id}`} className="btn-ghost col-span-2 sm:col-span-1">
            <Plus size={18} /> Add card
          </Link>
        </div>
        {playing && (
          <div className="rounded-xl border border-gold/40 bg-gold/5 p-2" aria-label="Playlist controls">
            <PlayerControls />
          </div>
        )}
      </header>

      {set.cards.length ? (
        <SortableList items={set.cards} label={`Cards in ${set.name}`} onReorder={(ids) => useLibrary.getState().reorderCards(set.id, ids)} renderItem={(card, handle) => <CardRow card={card} set={set} handle={handle} showSet={false} />} />
      ) : (
        <EmptyState icon={<Plus size={36} />} title="This set is empty" message="Add a card to build your playlist." action={<Link to={`/cards/new?set=${set.id}`} className="btn-primary">Create a card</Link>} />
      )}

      <SetFormSheet open={editing} set={set} onClose={() => setEditing(false)} onSave={(name, description) => useLibrary.getState().updateSet(set.id, { name, description })} />
    </>
  )
}
