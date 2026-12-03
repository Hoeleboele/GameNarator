import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ImageOff } from 'lucide-react'
import { allCards, useLibrary } from '../store/library'
import { useDocumentTitle } from '../hooks'
import { EmptyState, PageHeader } from '../components/ui'

export function Gallery() {
  useDocumentTitle('Artwork Gallery')
  const sets = useLibrary((s) => s.sets)
  const [setId, setSetId] = useState('')
  const art = useMemo(() => allCards(sets).filter((c) => c.card.image && (!setId || c.set.id === setId)), [sets, setId])

  return (
    <>
      <PageHeader
        title="Artwork Gallery"
        subtitle={`${art.length} illustrated card${art.length === 1 ? '' : 's'}`}
        actions={
          <select className="input min-h-11 w-auto py-2" aria-label="Filter by set" value={setId} onChange={(e) => setSetId(e.target.value)}>
            <option value="">All sets</option>
            {sets.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        }
      />
      {art.length ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {art.map(({ card, set }) => (
            <li key={card.id}>
              <Link to={`/cards/${card.id}`} className="tcg-frame group block shadow-soft" aria-label={`${card.name}, ${set.name}`}>
                <div className="tcg-inner relative aspect-square overflow-hidden">
                  <img src={card.thumbnail || card.image} alt="" loading="lazy" className="size-full object-cover transition group-hover:scale-105" />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-2 pt-8 text-white">
                    <p className="truncate font-display text-sm font-bold">{card.name}</p>
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={<ImageOff size={36} />} title="No artwork yet" message="Upload artwork when creating or editing a card and it will appear here." action={<Link to="/cards/new" className="btn-primary">Create a card</Link>} />
      )}
    </>
  )
}
