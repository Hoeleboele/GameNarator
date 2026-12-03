import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { FolderPlus, Library, MoreVertical, Play, Upload } from 'lucide-react'
import type { CardSet } from '../types'
import { useLibrary } from '../store/library'
import { useDocumentTitle, useLongPress } from '../hooks'
import { importFromFile } from '../lib/actions'
import { playSet, setMenu } from '../lib/setActions'
import { SortableList } from '../components/SortableList'
import { SetFormSheet } from '../components/SetFormSheet'
import { EmptyState, PageHeader } from '../components/ui'

function SetRow({ set, handle, onEdit }: { set: CardSet; handle: React.ReactNode; onEdit: () => void }) {
  const navigate = useNavigate()
  const { consumeClick, ...lp } = useLongPress(() => setMenu(set, navigate, onEdit))
  const art = set.cards.find((c) => c.thumbnail || c.image)
  return (
    <div className="panel flex items-center gap-1 p-1.5 pr-1">
      {handle}
      <Link to={`/sets/${set.id}`} {...lp} onClick={(e) => consumeClick() && e.preventDefault()} className="flex min-h-14 min-w-0 flex-1 select-none items-center gap-3 rounded-xl px-1.5 [-webkit-touch-callout:none]">
        <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-gradient-to-br from-accent/40 to-gold-soft">
          {art ? <img src={art.thumbnail || art.image} alt="" loading="lazy" className="size-full object-cover" /> : <Library className="text-gold" size={24} />}
        </div>
        <div className="min-w-0">
          <p className="truncate font-display text-base font-bold">{set.name}</p>
          <p className="truncate text-sm text-muted">{set.description || 'No description'}</p>
          <p className="text-xs text-muted">{set.cards.length} card{set.cards.length === 1 ? '' : 's'}</p>
        </div>
      </Link>
      <button className="icon-btn bg-gold/15 text-gold" aria-label={`Play all in ${set.name}`} onClick={() => playSet(set)}>
        <Play size={20} />
      </button>
      <button className="icon-btn" aria-label={`More actions for ${set.name}`} onClick={() => setMenu(set, navigate, onEdit)}>
        <MoreVertical size={20} />
      </button>
    </div>
  )
}

export default function Sets() {
  useDocumentTitle('Sets')
  const sets = useLibrary((s) => s.sets)
  const { addSet, updateSet, reorderSets } = useLibrary.getState()
  const [form, setForm] = useState<{ open: boolean; set?: CardSet }>({ open: false })

  return (
    <>
      <PageHeader
        title="Card Sets"
        subtitle="Drag the handle to reorder. Long-press a set for more actions."
        actions={
          <>
            <button className="btn-ghost" onClick={() => void importFromFile()}>
              <Upload size={18} /> Import
            </button>
            <button className="btn-primary" onClick={() => setForm({ open: true })}>
              <FolderPlus size={18} /> New set
            </button>
          </>
        }
      />
      {sets.length ? (
        <SortableList items={sets} label="Card sets" onReorder={reorderSets} renderItem={(set, handle) => <SetRow set={set} handle={handle} onEdit={() => setForm({ open: true, set })} />} />
      ) : (
        <EmptyState icon={<Library size={40} />} title="No sets yet" message="Sets group cards - Heroes, Monsters, Artifacts, Spells…" action={<button className="btn-primary" onClick={() => setForm({ open: true })}>Create your first set</button>} />
      )}
      <SetFormSheet open={form.open} set={form.set} onClose={() => setForm({ open: false })} onSave={(name, description) => (form.set ? updateSet(form.set.id, { name, description }) : addSet(name, description))} />
    </>
  )
}
