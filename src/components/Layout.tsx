import { useEffect, useRef, type ReactNode } from 'react'
import { NavLink, Outlet, useLocation, Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { AudioLines, Images, LayoutDashboard, Layers, Library, Menu, PanelLeftClose, PanelLeftOpen, Plus, Search, Settings as SettingsIcon, X, Sparkles } from 'lucide-react'
import { useUI } from '../store/ui'
import { useLibrary } from '../store/library'
import { MiniPlayer } from './MiniPlayer'
import { GlobalOverlays } from './ui'

const PRIMARY = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/sets', label: 'Sets', icon: Library },
  { to: '/cards', label: 'Cards', icon: Layers },
  { to: '/search', label: 'Search', icon: Search },
  { to: '/settings', label: 'Settings', icon: SettingsIcon },
]
const SECONDARY = [
  { to: '/studio', label: 'Narration Studio', icon: AudioLines },
  { to: '/gallery', label: 'Artwork Gallery', icon: Images },
]

function Brand({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <Link to="/dashboard" className="flex min-h-11 items-center gap-2.5" aria-label="Card Flavor Narrator home">
      <img src="./favicon.svg" alt="" className="size-9 rounded-xl" />
      {!collapsed && <span className="h-display gold-text text-lg leading-tight">Card Flavor Narrator</span>}
    </Link>
  )
}

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `flex min-h-12 items-center gap-3 rounded-xl px-3 font-medium transition hover:bg-surface2 ${isActive ? 'bg-accent/15 text-gold ring-1 ring-gold/40' : 'text-ink'}`

function Sidebar() {
  const collapsed = useUI((s) => s.sidebarCollapsed)
  const toggle = useUI((s) => s.toggleSidebar)
  return (
    <aside className={`hidden shrink-0 flex-col gap-2 border-r border-line bg-surface p-3 transition-[width] lg:flex ${collapsed ? 'w-[4.75rem]' : 'w-64'}`} aria-label="Sidebar">
      <div className={`mb-2 flex items-center ${collapsed ? 'justify-center' : 'justify-between'}`}>
        <Brand collapsed={collapsed} />
      </div>
      <nav aria-label="Main" className="flex flex-col gap-1">
        {[...PRIMARY, ...SECONDARY].map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} className={linkClass} title={collapsed ? label : undefined} aria-label={label}>
            <Icon size={22} className="shrink-0" />
            {!collapsed && label}
          </NavLink>
        ))}
      </nav>
      <Link to="/cards/new" className={`btn-gold mt-3 ${collapsed ? 'px-0' : ''}`} aria-label="Create card">
        <Plus size={20} />
        {!collapsed && 'Create card'}
      </Link>
      <button className="btn-ghost mt-auto" onClick={toggle} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed}>
        {collapsed ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}
        {!collapsed && 'Collapse'}
      </button>
    </aside>
  )
}

function Drawer() {
  const open = useUI((s) => s.drawerOpen)
  const setOpen = useUI((s) => s.setDrawer)
  const location = useLocation()
  useEffect(() => setOpen(false), [location.pathname, setOpen])
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, setOpen])

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <motion.div className="absolute inset-0 bg-black/60" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            className="safe-t absolute inset-y-0 left-0 flex w-[80%] max-w-xs flex-col gap-1 border-r border-line bg-surface p-4"
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', damping: 32, stiffness: 320 }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={{ left: 0.6, right: 0 }}
            onDragEnd={(_, info) => info.offset.x < -70 && setOpen(false)}
          >
            <div className="mb-3 flex items-center justify-between">
              <Brand />
              <button className="icon-btn" aria-label="Close menu" onClick={() => setOpen(false)}>
                <X size={22} />
              </button>
            </div>
            <nav aria-label="Menu" className="flex flex-col gap-1">
              {[...PRIMARY, ...SECONDARY].map(({ to, label, icon: Icon }) => (
                <NavLink key={to} to={to} className={linkClass}>
                  <Icon size={22} />
                  {label}
                </NavLink>
              ))}
            </nav>
            <p className="mt-auto flex items-center gap-2 px-2 text-xs text-muted">
              <Sparkles size={14} /> Swipe left to close
            </p>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  )
}

function BottomNav() {
  return (
    <nav aria-label="Primary" className="safe-b z-30 border-t border-line bg-surface/95 backdrop-blur lg:hidden">
      <ul className="mx-auto grid max-w-xl grid-cols-5">
        {PRIMARY.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <NavLink to={to} className={({ isActive }) => `flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${isActive ? 'text-gold' : 'text-muted'}`}>
              <Icon size={22} aria-hidden />
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

function Fab() {
  return (
    <Link
      to="/cards/new"
      aria-label="Create card"
      className="absolute bottom-4 right-4 z-20 inline-flex size-14 items-center justify-center rounded-full bg-gold text-bg shadow-card transition active:scale-90 lg:hidden"
    >
      <Plus size={28} />
    </Link>
  )
}

export function Shell(): ReactNode {
  const location = useLocation()
  const setDrawer = useUI((s) => s.setDrawer)
  const ready = useLibrary((s) => s.ready)
  const scroller = useRef<HTMLElement>(null)
  const immersive = /^\/cards\/(new|[^/]+\/edit)$/.test(location.pathname)

  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 })
  }, [location.pathname])

  return (
    <div className="flex h-dvh overflow-hidden bg-bg">
      <a href="#main" onClick={(e) => (e.preventDefault(), scroller.current?.focus())} className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2 focus:text-accent-ink">
        Skip to content
      </a>
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="safe-t z-20 flex items-center justify-between border-b border-line bg-surface/95 px-2 backdrop-blur lg:hidden">
          <button className="icon-btn" aria-label="Open menu" onClick={() => setDrawer(true)}>
            <Menu size={24} />
          </button>
          <Brand />
          <Link to="/search" className="icon-btn" aria-label="Search">
            <Search size={22} />
          </Link>
        </header>

        <div className="relative min-h-0 flex-1">
          <main id="main" ref={scroller} tabIndex={-1} className="h-full overflow-y-auto overscroll-contain outline-none">
            <motion.div key={location.pathname} className="mx-auto w-full max-w-6xl px-4 pb-24 pt-5 sm:px-6" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}>
              {ready ? <Outlet /> : <p className="py-20 text-center text-muted">Loading your library…</p>}
            </motion.div>
          </main>
          {!immersive && <Fab />}
        </div>

        <MiniPlayer />
        {!immersive && <BottomNav />}
      </div>
      <Drawer />
      <GlobalOverlays />
    </div>
  )
}
