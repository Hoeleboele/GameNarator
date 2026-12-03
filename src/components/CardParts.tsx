import { Link, useNavigate } from 'react-router-dom'
import { Heart, Loader2, MoreVertical, Pause, Play, RotateCcw, Sparkles, Square, Mic } from 'lucide-react'
import type { Card, CardSet } from '../types'
import { useLibrary } from '../store/library'
import { usePlayer } from '../narration/player'
import { useLongPress } from '../hooks'
import { cardMenu } from '../lib/actions'
import { ProgressBar } from './ui'

/** Play / pause / stop / replay for one card. Works with unsaved (ephemeral) cards too. */
export function useCardPlayback(card: Card, ephemeral = false) {
  const status = usePlayer((s) => s.status)
  const current = usePlayer((s) => s.queue[s.index]?.cardId === card.id)
  const player = usePlayer.getState
  const active = current && status !== 'idle'
  return {
    active,
    status: active ? status : 'idle',
    toggle: () => {
      if (active && status === 'playing') player().pause()
      else if (active && status === 'paused') player().resume()
      else if (active && status === 'loading') player().stop()
      else player().playQueue([{ cardId: card.id, card: ephemeral ? card : undefined }])
    },
    replay: () => player().playQueue([{ cardId: card.id, card: ephemeral ? card : undefined }]),
    stop: () => player().stop(),
  }
}

export function PlayIcon({ status, size = 22 }: { status: string; size?: number }) {
  if (status === 'loading') return <Loader2 size={size} className="animate-spin" />
  return status === 'playing' ? <Pause size={size} /> : <Play size={size} className="translate-x-[1px]" />
}

const playLabel = (status: string) => (status === 'playing' ? 'Pause' : status === 'loading' ? 'Cancel loading' : 'Play')

export function NarrationControls({ card, ephemeral }: { card: Card; ephemeral?: boolean }) {
  const pb = useCardPlayback(card, ephemeral)
  const progress = usePlayer((s) => s.progress)
  const seek = usePlayer((s) => s.seek)
  const engine = usePlayer((s) => s.engine)
  return (
    <div className="flex flex-col gap-2">
      <ProgressBar value={pb.active ? progress : 0} label="Narration progress" onSeek={pb.active && engine === 'kokoro' ? seek : undefined} />
      <div className="flex items-center justify-center gap-3">
        <button className="icon-btn border border-line" aria-label="Stop" disabled={!pb.active} onClick={pb.stop}>
          <Square size={18} />
        </button>
        <button className="inline-flex size-14 items-center justify-center rounded-full bg-gold text-bg shadow-soft transition active:scale-95" aria-label={playLabel(pb.status)} onClick={pb.toggle}>
          <PlayIcon status={pb.status} size={26} />
        </button>
        <button className="icon-btn border border-line" aria-label="Replay" disabled={!pb.active} onClick={pb.replay}>
          <RotateCcw size={18} />
        </button>
      </div>
    </div>
  )
}

type CardLike = Pick<Card, 'name' | 'flavorText' | 'image' | 'tags' | 'voicePreset'>

/** Premium trading-card style presentation. */
export function CardView({ card, setName, controls }: { card: CardLike; setName?: string; controls?: React.ReactNode }) {
  return (
    <article className="tcg-frame mx-auto w-full max-w-sm shadow-card" aria-label={`Card: ${card.name || 'Untitled'}`}>
      <div className="tcg-inner flex flex-col gap-3 p-3">
        <header className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface2/60 px-3 py-2">
          <h2 className="h-display min-w-0 break-words text-lg leading-tight">{card.name || 'Untitled Card'}</h2>
          <Sparkles size={18} className="shrink-0 text-gold" aria-hidden />
        </header>

        <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-gold/60 bg-gradient-to-br from-accent/40 via-surface2 to-gold-soft">
          {card.image ? (
            <img src={card.image} alt={`Artwork for ${card.name}`} className="size-full object-cover" />
          ) : (
            <div className="flex size-full items-center justify-center text-gold/70">
              <Sparkles size={56} aria-hidden />
            </div>
          )}
          {setName && <span className="absolute bottom-2 left-2 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">{setName}</span>}
        </div>

        <blockquote className="min-h-24 whitespace-pre-line rounded-xl border border-line bg-surface/80 px-4 py-3 text-center font-flavor text-lg italic leading-snug">
          {card.flavorText ? `“${card.flavorText.replace(/^["“”]+|["“”]+$/g, '')}”` : <span className="text-muted">Your flavor text appears here…</span>}
        </blockquote>

        <footer className="flex flex-wrap items-center gap-2 text-xs">
          <span className="chip border-gold/50 text-gold">
            <Mic size={12} aria-hidden /> {card.voicePreset}
          </span>
          {card.tags.map((t) => (
            <span key={t} className="chip">
              #{t}
            </span>
          ))}
        </footer>
        {controls}
      </div>
    </article>
  )
}

export function CardRow({ card, set, handle, showSet = true }: { card: Card; set: CardSet; handle?: React.ReactNode; showSet?: boolean }) {
  const navigate = useNavigate()
  const toggleFavorite = useLibrary((s) => s.toggleFavorite)
  const pb = useCardPlayback(card)
  const lp = useLongPress(() => cardMenu(card, set, navigate))
  const { consumeClick, ...lpProps } = lp

  return (
    <div className={`panel flex items-center gap-1 p-1.5 pr-1 transition ${pb.active ? 'border-gold ring-1 ring-gold' : ''}`}>
      {handle}
      <Link
        to={`/cards/${card.id}`}
        {...lpProps}
        onClick={(e) => consumeClick() && e.preventDefault()}
        className="flex min-h-14 min-w-0 flex-1 select-none items-center gap-3 rounded-xl px-1.5 py-1 [-webkit-touch-callout:none]"
      >
        <div className="size-14 shrink-0 overflow-hidden rounded-lg border border-line bg-gradient-to-br from-accent/40 to-gold-soft">
          {card.thumbnail || card.image ? <img src={card.thumbnail || card.image} alt="" loading="lazy" className="size-full object-cover" /> : <Sparkles className="m-auto mt-4 text-gold/80" size={22} aria-hidden />}
        </div>
        <div className="min-w-0">
          <p className="truncate font-semibold">{card.name || 'Untitled card'}</p>
          <p className="line-clamp-1 font-flavor text-[15px] italic text-muted">{card.flavorText}</p>
          {showSet && <p className="truncate text-xs text-muted">{set.name}</p>}
        </div>
      </Link>
      <button className="icon-btn" aria-label={card.favorite ? `Unfavorite ${card.name}` : `Favorite ${card.name}`} aria-pressed={card.favorite} onClick={() => toggleFavorite(card.id)}>
        <Heart size={20} className={card.favorite ? 'fill-gold text-gold' : ''} />
      </button>
      <button className="icon-btn bg-gold/15 text-gold" aria-label={`${playLabel(pb.status)} ${card.name}`} onClick={pb.toggle}>
        <PlayIcon status={pb.status} size={20} />
      </button>
      <button className="icon-btn hidden sm:inline-flex" aria-label={`More actions for ${card.name}`} onClick={() => cardMenu(card, set, navigate)}>
        <MoreVertical size={20} />
      </button>
    </div>
  )
}

/** Compact artwork tile for horizontal carousels. */
export function CardTile({ card, set }: { card: Card; set: CardSet }) {
  return (
    <Link to={`/cards/${card.id}`} className="group w-36 shrink-0 snap-start sm:w-40" aria-label={`${card.name}, ${set.name}`}>
      <div className="tcg-frame shadow-soft transition group-active:scale-[0.97]">
        <div className="tcg-inner p-1.5">
          <div className="aspect-[4/3] overflow-hidden rounded-lg bg-gradient-to-br from-accent/40 to-gold-soft">
            {card.thumbnail || card.image ? <img src={card.thumbnail || card.image} alt="" loading="lazy" className="size-full object-cover" /> : <Sparkles className="m-auto mt-6 text-gold/80" aria-hidden />}
          </div>
          <p className="mt-1.5 truncate px-1 font-display text-sm font-semibold">{card.name}</p>
          <p className="truncate px-1 pb-1 text-xs text-muted">{set.name}</p>
        </div>
      </div>
    </Link>
  )
}
