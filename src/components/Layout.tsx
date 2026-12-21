import { useEffect, useState, type ReactNode } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3, BookOpen, Bot, Clapperboard, Drama, FileStack, GraduationCap, Headphones, Home, Library,
  ListChecks, Menu, Mic, PenLine, ScrollText, Search, Settings, Sparkles, Feather, Timer, X,
} from 'lucide-react'
import { motion } from 'motion/react'
import { MiniPlayer } from './MiniPlayer'

export const NAV: { to: string; label: string; icon: ReactNode; group?: string }[] = [
  { to: '/', label: 'דף הבית', icon: <Home size={18} /> },
  { to: '/curriculum', label: 'תוכנית הלימודים', icon: <GraduationCap size={18} /> },
  { to: '/works', label: 'יצירות ספרות', icon: <Library size={18} /> },
  { to: '/works?genre=poetry', label: 'שירה', icon: <Feather size={18} />, group: 'סוגות' },
  { to: '/works?genre=story', label: 'סיפורים קצרים', icon: <ScrollText size={18} />, group: 'סוגות' },
  { to: '/works?genre=novel', label: 'רומנים', icon: <BookOpen size={18} />, group: 'סוגות' },
  { to: '/works?genre=drama', label: 'דרמה', icon: <Drama size={18} />, group: 'סוגות' },
  { to: '/concepts', label: 'מושגים ספרותיים', icon: <Sparkles size={18} />, group: 'לומדים' },
  { to: '/practice', label: 'תרגולים', icon: <PenLine size={18} />, group: 'לומדים' },
  { to: '/oral', label: 'תרגול בעל פה', icon: <Mic size={18} />, group: 'לומדים' },
  { to: '/exam', label: 'סימולציות בגרות', icon: <Timer size={18} />, group: 'לומדים' },
  { to: '/videos', label: 'סרטוני למידה', icon: <Clapperboard size={18} />, group: 'לומדים' },
  { to: '/listen', label: 'הקראות', icon: <Headphones size={18} />, group: 'לומדים' },
  { to: '/materials', label: 'החומרים שלי', icon: <FileStack size={18} />, group: 'אישי' },
  { to: '/tutor', label: 'המורה האישי', icon: <Bot size={18} />, group: 'אישי' },
  { to: '/progress', label: 'ההתקדמות שלי', icon: <BarChart3 size={18} />, group: 'אישי' },
  { to: '/settings', label: 'הגדרות', icon: <Settings size={18} />, group: 'אישי' },
]

const MOBILE_TABS = [
  { to: '/', label: 'בית', icon: <Home size={21} /> },
  { to: '/works', label: 'יצירות', icon: <Library size={21} /> },
  { to: '/practice', label: 'תרגול', icon: <ListChecks size={21} /> },
  { to: '/oral', label: 'בעל פה', icon: <Mic size={21} /> },
]

function isActive(to: string, path: string, search: string) {
  const [p, q] = to.split('?')
  if (q) return path === p && search.includes(q)
  if (p === '/') return path === '/'
  if (p === '/works') return path.startsWith('/works') && !search.includes('genre=')
  return path.startsWith(p)
}

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  const loc = useLocation()
  let lastGroup: string | undefined
  return (
    <nav className="space-y-0.5">
      {NAV.map((n) => {
        const header = n.group && n.group !== lastGroup ? n.group : null
        lastGroup = n.group
        const active = isActive(n.to, loc.pathname, loc.search)
        return (
          <div key={n.to}>
            {header && <div className="px-3 pb-1 pt-4 text-[11px] font-bold uppercase tracking-wider text-slate-400">{header}</div>}
            <NavLink
              to={n.to}
              onClick={onNavigate}
              className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${active ? 'bg-brand-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'}`}
            >
              <span className={active ? 'text-white' : 'text-slate-400'}>{n.icon}</span>
              {n.label}
            </NavLink>
          </div>
        )
      })}
    </nav>
  )
}

function Brand() {
  return (
    <div className="flex items-center gap-2.5 px-2">
      <img src="./favicon.svg" alt="" className="h-9 w-9" />
      <div>
        <div className="text-lg font-black tracking-tight text-ink">LITERA</div>
        <div className="-mt-1 text-[11px] text-muted">לומדים ספרות לבגרות</div>
      </div>
    </div>
  )
}

export function Layout({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const loc = useLocation()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [loc.pathname])

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (q.trim()) nav(`/search?q=${encodeURIComponent(q.trim())}`)
  }

  return (
    <div className="min-h-screen">
      {/* desktop sidebar */}
      <aside className="fixed inset-y-0 right-0 z-30 hidden w-64 flex-col border-l border-slate-200/70 bg-white/80 px-3 py-5 backdrop-blur lg:flex">
        <Brand />
        <div className="mt-5 flex-1 overflow-y-auto pb-6">
          <NavItems />
        </div>
      </aside>

      <div className="lg:mr-64">
      {/* top bar */}
      <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-canvas/85 backdrop-blur" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <button className="btn-ghost !p-2 lg:hidden" onClick={() => setOpen(true)} aria-label="תפריט">
            <Menu size={22} />
          </button>
          <div className="lg:hidden"><Brand /></div>
          <form onSubmit={submit} className="relative mr-auto hidden w-full max-w-md md:block">
            <Search size={17} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="חיפוש בכל החומר: דמות, סמל, מושג, קובץ…" className="input !pr-9" />
          </form>
          <NavLink to="/search" className="btn-ghost mr-auto !p-2 md:hidden" aria-label="חיפוש"><Search size={21} /></NavLink>
        </div>
      </header>

      {/* mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/30" onClick={() => setOpen(false)} />
          <motion.div initial={{ x: 300 }} animate={{ x: 0 }} transition={{ type: 'spring', damping: 30, stiffness: 320 }} className="absolute inset-y-0 right-0 w-72 overflow-y-auto bg-white px-3 py-5 shadow-xl" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 1.25rem)' }}>
            <div className="mb-4 flex items-center justify-between">
              <Brand />
              <button className="btn-ghost !p-2" onClick={() => setOpen(false)} aria-label="סגור"><X size={20} /></button>
            </div>
            <NavItems onNavigate={() => setOpen(false)} />
          </motion.div>
        </div>
      )}

      <main className="mx-auto max-w-6xl px-4 pb-32 pt-6 lg:px-8 lg:pb-16">
        <motion.div key={loc.pathname} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>{children}</motion.div>
      </main>
      </div>

      <MiniPlayer />

      {/* mobile tab bar */}
      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 backdrop-blur lg:hidden">
        <div className="grid grid-cols-5">
          {MOBILE_TABS.map((t) => {
            const active = isActive(t.to, loc.pathname, loc.search)
            return (
              <NavLink key={t.to} to={t.to} className={`relative flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${active ? 'text-brand-600' : 'text-slate-500'}`}>
                {active && <motion.span layoutId="tabbar-dot" className="absolute top-0 h-1 w-8 rounded-b-full bg-brand-600" />}
                <motion.span animate={active ? { y: -2, scale: 1.1 } : { y: 0, scale: 1 }}>{t.icon}</motion.span>
                {t.label}
              </NavLink>
            )
          })}
          <button onClick={() => setOpen(true)} className="flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium text-slate-500">
            <Menu size={21} />
            עוד
          </button>
        </div>
      </nav>
    </div>
  )
}
