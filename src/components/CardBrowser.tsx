import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Clock, History, Library, Play, Search, SearchX, X } from 'lucide-react'
import { useLibrary } from '../store/library'
import { searchHistory } from '../store/settings'
import { usePlayer } from '../narration/player'
import { VOICE_NAMES } from '../narration/voices'
import { DEFAULT_FILTERS, SORT_LABELS, allTags, filterCards, filterSets, suggestions, type Filters, type SortKey } from '../lib/search'
import { CardRow } from './CardParts'
import { EmptyState } from './ui'

interface Props {
  withSearch?: boolean
  initialQuery?: string
  initialSetId?: string
  onQueryChange?: (q: string) => void
}

export function CardBrowser({ withSearch = false, initialQuery = '', initialSetId = '', onQueryChange }: Props) {
  const sets = useLibrary((s) => s.sets)
  const [filters, setFilters] = useState<Filters>({ ...DEFAULT_FILTERS, query: initialQuery, setId: initialSetId, sort: initialQuery ? 'relevance' : 'created' })
  const [focused, setFocused] = useState(false)
  const [history, setHistory] = useState(searchHistory.get)
  const patch = (p: Partial<Filters>) => setFilters((f) => ({ ...f, ...p }))

  const hits = useMemo(() => filterCards(sets, filters), [sets, filters])
  const matchedSets = useMemo(() => (withSearch ? filterSets(sets, filters.query) : []), [sets, filters.query, withSearch])
  const tags = useMemo(() => allTags(sets), [sets])
  const suggest = useMemo(() => suggestions(sets, filters.query), [sets, filters.query])
  const sortKeys = (Object.keys(SORT_LABELS) as SortKey[]).filter((k) => withSearch || k !== 'relevance')

  const setQuery = (query: string) => {
    patch({ query, sort: query && filters.sort === 'created' ? 'relevance' : !query && filters.sort === 'relevance' ? 'created' : filters.sort })
    onQueryChange?.(query)
  }
  const commit = (q: string) => {
    searchHistory.add(q)
    setHistory(searchHistory.get())
  }
  const hasFilters = filters.setId || filters.voice || filters.tag || filters.favoritesOnly || filters.recentlyNarrated || filters.recentlyCreated
  const totalCards = sets.reduce((n, s) => n + s.cards.length, 0)
  const showPopup = withSearch && focused && (suggest.length > 0 || (!filters.query && history.length > 0))

  return (
    <div className="flex flex-col gap-4">
      {withSearch && (
        <div className="relative">
          <div className="relative">
            <Search size={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
            <input
              type="search"
              role="combobox"
              aria-expanded={showPopup}
              aria-controls="search-popup"
              aria-label="Search cards, sets and tags"
              className="input pl-12 pr-12"
              placeholder="Search cards, flavor text, sets, tags…"
              value={filters.query}
              autoComplete="off"
              enterKeyHint="search"
              onFocus={() => setFocused(true)}
              onBlur={() => setTimeout(() => setFocused(false), 150)}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (commit(filters.query), (e.target as HTMLInputElement).blur())}
            />
            {filters.query && (
              <button className="icon-btn absolute right-1 top-1/2 -translate-y-1/2" aria-label="Clear search" onClick={() => setQuery('')}>
                <X size={18} />
              </button>
            )}
          </div>
          {showPopup && (
            <ul id="search-popup" role="listbox" className="panel absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-y-auto p-1.5">
              {filters.query
                ? suggest.map((s) => (
                    <li key={s} role="option" aria-selected={false}>
                      <button className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left hover:bg-surface2" onMouseDown={(e) => e.preventDefault()} onClick={() => (setQuery(s), commit(s))}>
                        <Search size={16} className="text-muted" /> {s}
                      </button>
                    </li>
                  ))
                : (
                    <>
                      <li className="flex items-center justify-between px-3 py-1 text-xs font-semibold uppercase tracking-wide text-muted">
                        Recent searches
                        <button
                          className="min-h-8 px-2 normal-case underline"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            searchHistory.clear()
                            setHistory([])
                          }}
                        >
                          Clear
                        </button>
                      </li>
                      {history.map((h) => (
                        <li key={h} role="option" aria-selected={false}>
                          <button className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left hover:bg-surface2" onMouseDown={(e) => e.preventDefault()} onClick={() => setQuery(h)}>
                            <History size={16} className="text-muted" /> {h}
                          </button>
                        </li>
                      ))}
                    </>
                  )}
            </ul>
          )}
        </div>
      )}

      <div className="flex flex-col gap-3">
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0" role="group" aria-label="Quick filters">
          {(
            [
              ['favoritesOnly', 'Favorites'],
              ['recentlyNarrated', 'Recently narrated'],
              ['recentlyCreated', 'Recently created'],
            ] as const
          ).map(([key, label]) => (
            <button key={key} className={`chip min-h-10 shrink-0 px-4 text-sm ${filters[key] ? 'chip-active' : ''}`} aria-pressed={filters[key]} onClick={() => patch({ [key]: !filters[key] })}>
              {label}
            </button>
          ))}
          {hasFilters && (
            <button className="chip min-h-10 shrink-0 px-4 text-sm" onClick={() => patch({ setId: '', voice: '', tag: '', favoritesOnly: false, recentlyNarrated: false, recentlyCreated: false })}>
              <X size={14} /> Reset
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          <Select label="Set" value={filters.setId} onChange={(v) => patch({ setId: v })} options={sets.map((s) => [s.id, s.name])} all="All sets" />
          <Select label="Voice" value={filters.voice} onChange={(v) => patch({ voice: v })} options={VOICE_NAMES.map((v) => [v, v])} all="All voices" />
          <Select label="Tag" value={filters.tag} onChange={(v) => patch({ tag: v })} options={tags.map((t) => [t.tag, `#${t.tag} (${t.count})`])} all="All tags" />
          <Select label="Sort by" value={filters.sort} onChange={(v) => patch({ sort: v as SortKey })} options={sortKeys.map((k) => [k, SORT_LABELS[k]])} />
        </div>
      </div>

      {matchedSets.length > 0 && (
        <section aria-label="Matching sets">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">Sets</h2>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {matchedSets.map((s) => (
              <Link key={s.id} to={`/sets/${s.id}`} className="panel flex min-h-14 items-center gap-3 px-4 py-2" onClick={() => commit(filters.query)}>
                <Library size={20} className="text-gold" />
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{s.name}</span>
                  <span className="text-xs text-muted">{s.cards.length} cards</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section aria-label="Cards" aria-live="polite">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
            {hits.length} card{hits.length === 1 ? '' : 's'}
          </h2>
          {hits.length > 1 && (
            <button className="btn-ghost min-h-10 px-3" onClick={() => usePlayer.getState().playCards(hits.map((h) => h.card.id))}>
              <Play size={16} /> Play results
            </button>
          )}
        </div>
        {hits.length ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {hits.map(({ card, set }) => (
              <CardRow key={card.id} card={card} set={set} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={totalCards && (filters.query || hasFilters) ? <SearchX size={36} /> : <Clock size={36} />}
            title={totalCards ? 'No cards match' : 'No cards yet'}
            message={totalCards ? 'Try different words or clear some filters.' : 'Create your first card to start narrating.'}
            action={!totalCards && <Link to="/cards/new" className="btn-primary">Create a card</Link>}
          />
        )}
      </section>
    </div>
  )
}

function Select({ label, value, onChange, options, all }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][]; all?: string }) {
  return (
    <label className="block">
      <span className="sr-only">{label}</span>
      <select className="input min-h-11 py-2 text-sm" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>
        {all && <option value="">{all}</option>}
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  )
}
