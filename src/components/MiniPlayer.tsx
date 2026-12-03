import { Link } from 'react-router-dom'
import { Repeat, Repeat1, SkipBack, SkipForward, Square } from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import { usePlayer } from '../narration/player'
import { useKokoro } from '../hooks'
import { formatDuration } from '../lib/util'
import { PlayIcon } from './CardParts'
import { ProgressBar } from './ui'

export function PlayerControls({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const status = usePlayer((s) => s.status)
  const repeat = usePlayer((s) => s.repeat)
  const queueLen = usePlayer((s) => s.queue.length)
  const p = usePlayer.getState
  const RepeatIcon = repeat === 'one' ? Repeat1 : Repeat
  const big = size === 'md'
  return (
    <div className="flex items-center justify-center gap-1">
      <button className={`icon-btn ${size === 'sm' ? 'hidden sm:inline-flex' : ''}`} aria-label={`Repeat: ${repeat}`} aria-pressed={repeat !== 'off'} onClick={() => p().cycleRepeat()}>
        <RepeatIcon size={19} className={repeat === 'off' ? 'text-muted' : 'text-gold'} />
      </button>
      <button className="icon-btn" aria-label="Previous" disabled={status === 'idle'} onClick={() => p().prev()}>
        <SkipBack size={20} className="fill-current" />
      </button>
      <button
        className={`inline-flex ${big ? 'size-14' : 'size-12'} items-center justify-center rounded-full bg-gold text-bg shadow-soft transition active:scale-95`}
        aria-label={status === 'playing' ? 'Pause' : status === 'loading' ? 'Loading' : 'Play'}
        onClick={() => (status === 'loading' ? undefined : p().toggle())}
      >
        <PlayIcon status={status} size={big ? 26 : 22} />
      </button>
      <button className="icon-btn" aria-label="Next" disabled={status === 'idle' || queueLen < 2} onClick={() => p().next()}>
        <SkipForward size={20} className="fill-current" />
      </button>
      <button className="icon-btn" aria-label="Stop" disabled={status === 'idle'} onClick={() => p().stop()}>
        <Square size={18} />
      </button>
    </div>
  )
}

export function MiniPlayer() {
  const { status, title, subtitle, voice, image, progress, elapsed, duration, engine, index, queue } = usePlayer()
  const seek = usePlayer((s) => s.seek)
  const kokoro = useKokoro()
  const cardId = queue[index]?.card ? undefined : queue[index]?.cardId

  const statusText =
    status === 'loading'
      ? kokoro.status === 'loading' && kokoro.progress > 0
        ? `Downloading AI voice… ${Math.round(kokoro.progress * 100)}%`
        : kokoro.status === 'loading'
          ? 'Loading AI voice…'
          : 'Preparing narration…'
      : `${voice}${engine ? ` · ${engine === 'speech' ? 'Browser voice' : engine === 'kokoro-stream' ? 'AI voice · live' : 'AI voice'}` : ''}`

  return (
    <AnimatePresence>
      {status !== 'idle' && (
        <motion.section
          initial={{ y: 40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 40, opacity: 0 }}
          aria-label="Now playing"
          className="z-30 border-t border-gold/40 bg-surface/95 px-3 pt-2 shadow-[0_-10px_30px_-12px_var(--shadow)] backdrop-blur"
        >
          <div className="mx-auto flex max-w-3xl flex-col gap-1">
            <div className="flex items-center gap-3">
              <div className="size-11 shrink-0 overflow-hidden rounded-lg border border-line bg-gradient-to-br from-accent/50 to-gold-soft">{image && <img src={image} alt="" className="size-full object-cover" />}</div>
              <div className="min-w-0 flex-1">
                {cardId ? (
                  <Link to={`/cards/${cardId}`} className="block truncate text-sm font-semibold">
                    {title}
                  </Link>
                ) : (
                  <p className="truncate text-sm font-semibold">{title}</p>
                )}
                <p className="truncate text-xs text-muted" aria-live="polite">
                  {subtitle && `${subtitle} · `}
                  {statusText}
                  {queue.length > 1 && ` · ${index + 1}/${queue.length}`}
                </p>
              </div>
              <PlayerControls size="sm" />
            </div>
            <div className="flex items-center gap-2 pb-1.5">
              <span className="w-9 text-right text-[11px] tabular-nums text-muted">{engine === 'kokoro' || engine === 'kokoro-stream' ? formatDuration(elapsed) : ''}</span>
              <div className="flex-1">
                <ProgressBar value={progress} label="Narration progress" onSeek={engine === 'kokoro' ? seek : undefined} />
              </div>
              <span className="w-9 text-[11px] tabular-nums text-muted">{engine === 'kokoro' && duration ? formatDuration(duration) : ''}</span>
            </div>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  )
}
