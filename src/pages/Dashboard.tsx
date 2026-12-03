import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Dices, FolderPlus, Headphones, Heart, Layers, Library, Plus, Upload } from 'lucide-react'
import { allCards, useLibrary } from '../store/library'
import { useSettings } from '../store/settings'
import { toast } from '../store/ui'
import { usePlayer } from '../narration/player'
import { useDocumentTitle, useKokoro } from '../hooks'
import { importFromFile } from '../lib/actions'
import { CardRow, CardTile } from '../components/CardParts'
import { KokoroPanel } from '../components/KokoroPanel'
import { PageHeader } from '../components/ui'
import { SetFormSheet } from '../components/SetFormSheet'

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div className="panel flex items-center gap-3 p-4">
      <div className="flex size-11 items-center justify-center rounded-xl bg-gold/15 text-gold">{icon}</div>
      <div>
        <p className="h-display text-2xl leading-none">{value}</p>
        <p className="mt-1 text-xs text-muted">{label}</p>
      </div>
    </div>
  )
}

function Carousel({ title, empty, children }: { title: string; empty: string; children: React.ReactNode[] }) {
  return (
    <section aria-label={title}>
      <h2 className="mb-2 font-display text-lg font-bold">{title}</h2>
      {children.length ? <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">{children}</div> : <p className="panel px-4 py-5 text-sm text-muted">{empty}</p>}
    </section>
  )
}

export default function Dashboard() {
  useDocumentTitle('Dashboard')
  const navigate = useNavigate()
  const sets = useLibrary((s) => s.sets)
  const addSet = useLibrary((s) => s.addSet)
  const engine = useSettings((s) => s.settings.engine)
  const kokoro = useKokoro()
  const [newSet, setNewSet] = useState(false)

  const stats = useMemo(() => {
    const cards = allCards(sets)
    const by = (key: 'lastViewedAt' | 'lastPlayedAt') =>
      cards
        .filter((c) => c.card[key])
        .sort((a, b) => new Date(b.card[key]!).getTime() - new Date(a.card[key]!).getTime())
        .slice(0, 10)
    return {
      cards,
      narrations: cards.reduce((n, c) => n + (c.card.plays ?? 0), 0),
      viewed: by('lastViewedAt'),
      narrated: by('lastPlayedAt'),
      favorites: cards.filter((c) => c.card.favorite).slice(0, 10),
    }
  }, [sets])

  const randomCard = () => {
    if (!stats.cards.length) return toast('Add a card first.')
    const pick = stats.cards[Math.floor(Math.random() * stats.cards.length)]
    usePlayer.getState().playCards([pick.card.id])
  }

  return (
    <>
      <PageHeader title="Your Grimoire" subtitle="Cards, stories and voices at a glance." />

      {engine !== 'speech' && !kokoro.downloaded && kokoro.supported && (
        <div className="mb-5">
          <KokoroPanel />
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat icon={<Library size={22} />} label="Sets" value={sets.length} />
        <Stat icon={<Layers size={22} />} label="Cards" value={stats.cards.length} />
        <Stat icon={<Headphones size={22} />} label="Narrations" value={stats.narrations} />
        <Stat icon={<Heart size={22} />} label="Favorites" value={stats.cards.filter((c) => c.card.favorite).length} />
      </div>

      <section aria-label="Quick actions" className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <button className="btn-ghost min-h-16 flex-col gap-1" onClick={() => setNewSet(true)}>
          <FolderPlus size={22} className="text-gold" /> Create Set
        </button>
        <Link to="/cards/new" className="btn-ghost min-h-16 flex-col gap-1">
          <Plus size={22} className="text-gold" /> Create Card
        </Link>
        <button className="btn-ghost min-h-16 flex-col gap-1" onClick={randomCard}>
          <Dices size={22} className="text-gold" /> Random Narration
        </button>
        <button className="btn-ghost min-h-16 flex-col gap-1" onClick={() => void importFromFile()}>
          <Upload size={22} className="text-gold" /> Import Collection
        </button>
      </section>

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <Carousel title="Recently viewed" empty="Cards you open show up here.">
          {stats.viewed.map(({ card, set }) => (
            <CardTile key={card.id} card={card} set={set} />
          ))}
        </Carousel>
        <Carousel title="Recently narrated" empty="Press play on a card to start your history.">
          {stats.narrated.map(({ card, set }) => (
            <CardTile key={card.id} card={card} set={set} />
          ))}
        </Carousel>
      </div>

      <section className="mt-8" aria-label="Favorite cards">
        <h2 className="mb-2 font-display text-lg font-bold">Favorite cards</h2>
        {stats.favorites.length ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {stats.favorites.map(({ card, set }) => (
              <CardRow key={card.id} card={card} set={set} />
            ))}
          </div>
        ) : (
          <p className="panel px-4 py-5 text-sm text-muted">Tap the heart on any card to pin it here.</p>
        )}
      </section>

      <SetFormSheet
        open={newSet}
        onClose={() => setNewSet(false)}
        onSave={(name, description) => {
          const s = addSet(name, description)
          navigate(`/sets/${s.id}`)
        }}
      />
    </>
  )
}
