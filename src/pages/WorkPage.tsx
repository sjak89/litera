import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowLeft, BookOpen, CheckCircle2, ChevronLeft, ChevronRight, ClipboardList, Clapperboard, ExternalLink, FileText, Flame,
  GraduationCap, Layers, Lightbulb, Mic, Network, PenLine, Play, Quote as QuoteIcon, RotateCw, Sparkles, StickyNote, Trash2, Users, X,
} from 'lucide-react'
import { DOC_KIND_LABEL, GENRE_LABEL, ORIGIN_LABEL, type Block, type Character, type Origin, type Work } from '../content/types'
import { db, getSetting, setSetting, uid } from '../db/db'
import { setSourceOrigin, useSourceOrigin, useWork } from '../lib/works'
import { Blocks, Empty, ListenButton, OriginChip, Reveal, Sources, Tabs } from '../components/ui'
import { Avatar, IslandScene, SymbolArt } from '../components/art/lotf'

type Tab = 'start' | 'learn' | 'plot' | 'characters' | 'symbols' | 'themes' | 'practice' | 'task' | 'sources'

const ALL_TABS: { id: Tab; label: string; icon: ReactNode }[] = [
  { id: 'start', label: 'מתחילים', icon: <Sparkles size={15} /> },
  { id: 'learn', label: 'הסברים', icon: <Lightbulb size={15} /> },
  { id: 'plot', label: 'עלילה', icon: <BookOpen size={15} /> },
  { id: 'characters', label: 'דמויות', icon: <Users size={15} /> },
  { id: 'symbols', label: 'סמלים', icon: <Flame size={15} /> },
  { id: 'themes', label: 'נושאים', icon: <Layers size={15} /> },
  { id: 'practice', label: 'תרגול', icon: <PenLine size={15} /> },
  { id: 'task', label: 'המטלה', icon: <ClipboardList size={15} /> },
  { id: 'sources', label: 'חומרים', icon: <FileText size={15} /> },
]

type Mode = 'short' | 'detailed' | 'simple' | 'exam' | 'deep'
const MODES: { id: Mode; label: string; emoji: string; hint: string }[] = [
  { id: 'simple', label: 'פשוט', emoji: '🙂', hint: 'כאילו מסבירים לחבר' },
  { id: 'short', label: 'קצר', emoji: '⚡', hint: 'דקה אחת' },
  { id: 'exam', label: 'למבחן', emoji: '🎯', hint: 'מה חייבים לזכור' },
  { id: 'detailed', label: 'מפורט', emoji: '📖', hint: 'התמונה המלאה' },
  { id: 'deep', label: 'מעמיק', emoji: '🧠', hint: 'רבדים ופרשנות' },
]

const text = (bs: Block[]) => bs.map((b) => b.text)

export default function WorkPage() {
  const { id } = useParams()
  const work = useWork(id)
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab) || 'start'
  const [stories, setStories] = useState(false)

  useEffect(() => {
    if (work) void db.visits.put({ key: `${work.id}:${tab}`, workId: work.id, section: tab, at: Date.now() })
  }, [work, tab])

  if (!work) return <Empty icon={<BookOpen />} title="היצירה לא נמצאה" />
  const tabs = ALL_TABS.filter((t) => (t.id === 'task' ? !!work.extras?.task : true))
  const go = (t: Tab) => { setParams({ tab: t }); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const isLotf = work.id === 'lord-of-the-flies'

  return (
    <div>
      <Hero work={work} isLotf={isLotf} onStories={() => setStories(true)} />
      <Tabs tabs={tabs} value={tab} onChange={go} sticky />
      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.22 }}>
          {tab === 'start' && <Start work={work} onStories={() => setStories(true)} go={go} />}
          {tab === 'learn' && <Learn work={work} />}
          {tab === 'plot' && <Plot work={work} />}
          {tab === 'characters' && <Characters work={work} />}
          {tab === 'symbols' && <Symbols work={work} />}
          {tab === 'themes' && <Themes work={work} />}
          {tab === 'practice' && <PracticeHub work={work} />}
          {tab === 'task' && <TaskTab work={work} />}
          {tab === 'sources' && <SourcesTab work={work} />}
        </motion.div>
      </AnimatePresence>
      <AnimatePresence>{stories && work.extras && <Stories work={work} onClose={() => setStories(false)} />}</AnimatePresence>
    </div>
  )
}

// ---------------------------------------------------------------- hero

function Hero({ work, isLotf, onStories }: { work: Work; isLotf: boolean; onStories: () => void }) {
  const closed = work.questions.filter((q) => q.type !== 'open').length
  return (
    <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4 }} className={`relative mb-4 overflow-hidden rounded-[28px] bg-gradient-to-br ${work.coverColor} text-white shadow-xl`}>
      {isLotf && <IslandScene className="absolute inset-0 h-full w-full object-cover opacity-90 [mask-image:linear-gradient(to_left,black_35%,transparent_85%)] max-md:opacity-35 max-md:[mask-image:none]" />}
      <div className="relative p-6 md:w-3/5 md:p-8">
        <Link to="/works" className="text-sm text-white/80 hover:text-white">→ יצירות ספרות</Link>
        <div className="mt-2 text-sm font-semibold text-white/85">{GENRE_LABEL[work.genre]} · {work.literature === 'world' ? 'ספרות עולם' : 'ספרות עברית'}{work.originalTitle ? ` · ${work.originalTitle}` : ''}</div>
        <h1 className="mt-1 font-serif text-5xl font-bold drop-shadow md:text-6xl">{work.title}</h1>
        <div className="mt-1 text-white/90">{work.author}{work.year ? `, ${work.year}` : ''}</div>
        <p className="mt-3 max-w-xl text-white/90">{work.tagline}</p>
        <div className="mt-4 flex flex-wrap gap-1.5 text-xs font-semibold">
          {[`${work.chapters.length} פרקים`, `${work.characters.length} דמויות`, `${work.motifs.length} סמלים ומוטיבים`, `${closed + work.questions.length - closed} שאלות`].map((c) => <span key={c} className="rounded-full bg-white/20 px-2.5 py-1 backdrop-blur">{c}</span>)}
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          {work.extras && <button onClick={onStories} className="btn shine bg-white text-slate-900 hover:bg-white/90"><Play size={16} /> היצירה בדקה</button>}
          <Link to={`/practice?work=${work.id}`} className="btn bg-white/20 text-white backdrop-blur hover:bg-white/30"><PenLine size={16} /> תרגול</Link>
          <Link to={`/oral?work=${work.id}`} className="btn bg-white/20 text-white backdrop-blur hover:bg-white/30"><Mic size={16} /> בעל פה</Link>
        </div>
      </div>
    </motion.div>
  )
}

// ---------------------------------------------------------------- stories ("the work in a minute")

function Stories({ work, onClose }: { work: Work; onClose: () => void }) {
  const cards = work.extras!.stories
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  const DUR = 6500
  useEffect(() => {
    if (paused) return
    const t = setTimeout(() => (i < cards.length - 1 ? setI(i + 1) : onClose()), DUR)
    return () => clearTimeout(t)
  }, [i, paused, cards.length, onClose])
  const c = cards[i]
  return (
    <motion.div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/90 p-3" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className={`relative flex h-full max-h-[760px] w-full max-w-md flex-col overflow-hidden rounded-3xl bg-gradient-to-br ${c.color} text-white shadow-2xl`} style={{ paddingTop: 'env(safe-area-inset-top)' }}
        onPointerDown={() => setPaused(true)} onPointerUp={() => setPaused(false)}>
        <div className="flex gap-1 p-3">
          {cards.map((_, k) => (
            <div key={k} className="h-1 flex-1 overflow-hidden rounded-full bg-white/30">
              <div className="h-full bg-white" style={{ width: k < i ? '100%' : k > i ? '0%' : undefined, animation: k === i ? `grow ${DUR}ms linear forwards` : undefined, animationPlayState: paused ? 'paused' : 'running' }} />
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between px-4">
          <span className="text-sm font-semibold text-white/85">{work.title} · {i + 1}/{cards.length}</span>
          <button onClick={onClose} className="rounded-full bg-white/20 p-2" aria-label="סגור"><X size={18} /></button>
        </div>
        <AnimatePresence mode="wait">
          <motion.div key={i} className="flex flex-1 flex-col items-center justify-center gap-6 px-8 text-center" initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 30 }} transition={{ duration: 0.3 }}>
            <motion.div initial={{ scale: 0.6, rotate: -8 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 200, damping: 14 }} className="float">
              <SymbolArt id={c.art} size={150} className="shadow-2xl" />
            </motion.div>
            <h2 className="font-serif text-4xl font-bold">{c.title}</h2>
            <p className="text-xl leading-9 text-white/95">{c.text}</p>
          </motion.div>
        </AnimatePresence>
        <div className="flex items-center justify-between p-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
          <button className="rounded-full bg-white/20 p-3 disabled:opacity-30" disabled={i === 0} onClick={() => setI(i - 1)} aria-label="הקודם"><ChevronRight /></button>
          <ListenButton text={`${c.title}. ${c.text}`} label="הקראה" className="!bg-white/20 !text-white" />
          <button className="rounded-full bg-white p-3 text-slate-900" onClick={() => (i < cards.length - 1 ? setI(i + 1) : onClose())} aria-label="הבא"><ChevronLeft /></button>
        </div>
      </div>
    </motion.div>
  )
}

// ---------------------------------------------------------------- start

function Start({ work, onStories, go }: { work: Work; onStories: () => void; go: (t: Tab) => void }) {
  const ex = work.extras
  return (
    <div className="space-y-5">
      {ex && (
        <Reveal>
          <button onClick={onStories} className="no-scrollbar -mx-4 flex w-[calc(100%+2rem)] gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:w-full md:px-0">
            {ex.stories.map((s, i) => (
              <div key={i} className={`relative flex h-44 w-28 shrink-0 flex-col items-center justify-end overflow-hidden rounded-2xl bg-gradient-to-br ${s.color} p-2 text-white shadow-md`}>
                <SymbolArt id={s.art} size={70} className="absolute top-4 opacity-95" />
                <span className="relative text-sm font-bold leading-tight drop-shadow">{s.title}</span>
              </div>
            ))}
          </button>
        </Reveal>
      )}

      <div className="grid gap-5 lg:grid-cols-5">
        <Reveal className="lg:col-span-3">
          <section className="card p-5 md:p-6">
            <div className="mb-3 flex items-center justify-between"><h2 className="flex items-center gap-2 text-lg font-bold"><GraduationCap size={19} className="text-brand-600" /> 5 דברים שחייבים לדעת לבגרות</h2><ListenButton label="" text={text(work.explanations.exam)} /></div>
            <ol className="space-y-2.5">
              {work.explanations.exam.slice(0, 6).map((b, i) => (
                <motion.li key={i} initial={{ opacity: 0, x: 12 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.06 }} className="flex gap-3 rounded-2xl bg-gradient-to-l from-brand-50 to-white p-3">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-600 text-sm font-bold text-white">{i + 1}</span>
                  <div><p className="leading-7 text-slate-800">{b.text}</p><Sources work={work} ids={b.sources} /></div>
                </motion.li>
              ))}
            </ol>
          </section>
        </Reveal>
        <div className="space-y-5 lg:col-span-2">
          {ex && <Reveal delay={0.05}><Facts work={work} /></Reveal>}
          {ex && <Reveal delay={0.1}><button onClick={() => go('plot')} className="card w-full p-5 text-right transition hover:shadow-lg"><h3 className="mb-1 font-bold">מד התרבות באי</h3><p className="mb-3 text-sm text-muted">כמה "תרבות" נשארת בכל פרק. לחץ לעלילה המלאה.</p><CivChart work={work} small /></button></Reveal>}
        </div>
      </div>

      <Reveal>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            { t: 'characters' as Tab, label: 'הכר את הדמויות', icon: <Users />, c: 'from-sky-400 to-blue-600' },
            { t: 'symbols' as Tab, label: 'סמלים ומוטיבים', icon: <Flame />, c: 'from-orange-400 to-rose-600' },
            { t: 'practice' as Tab, label: `${work.questions.length} שאלות תרגול`, icon: <PenLine />, c: 'from-emerald-400 to-teal-600' },
            { t: 'learn' as Tab, label: 'הסברים ב-5 רמות', icon: <Lightbulb />, c: 'from-violet-500 to-fuchsia-600' },
          ].map((x) => (
            <motion.button whileTap={{ scale: 0.96 }} key={x.t} onClick={() => go(x.t)} className={`flex h-28 flex-col justify-between rounded-2xl bg-gradient-to-br ${x.c} p-4 text-right text-white shadow-md`}>
              {x.icon}<span className="font-bold leading-tight">{x.label}</span>
            </motion.button>
          ))}
        </div>
      </Reveal>
    </div>
  )
}

function Facts({ work }: { work: Work }) {
  const facts = work.extras!.facts
  const [i, setI] = useState(0)
  const f = facts[i]
  return (
    <section className="card overflow-hidden">
      <div className="flex items-center justify-between bg-gradient-to-l from-amber-300 to-orange-400 px-5 py-3 text-amber-950">
        <h3 className="font-extrabold">💡 הידעת?</h3>
        <span className="text-xs font-semibold">{i + 1}/{facts.length}</span>
      </div>
      <div className="p-5">
        <AnimatePresence mode="wait">
          <motion.p key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="min-h-24 leading-7 text-slate-800">{f.text}</motion.p>
        </AnimatePresence>
        <div className="mt-2 flex items-center justify-between">
          {f.sources.length ? <Sources work={work} ids={f.sources} /> : <span className="text-xs text-muted">ידע כללי</span>}
          <button className="btn-soft !py-1.5" onClick={() => setI((i + 1) % facts.length)}>עוד אחד <ChevronLeft size={15} /></button>
        </div>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- learn

function Learn({ work }: { work: Work }) {
  const [mode, setMode] = useState<Mode>('simple')
  const blocks = work.explanations[mode]
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <div className="space-y-5 lg:col-span-2">
        <section className="card p-5 md:p-6">
          <div className="no-scrollbar -mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1">
            {MODES.map((m) => (
              <motion.button whileTap={{ scale: 0.95 }} key={m.id} onClick={() => setMode(m.id)} className={`flex min-w-24 shrink-0 flex-col items-center rounded-2xl border px-3 py-2.5 transition ${mode === m.id ? 'border-brand-500 bg-brand-600 text-white shadow-md' : 'border-slate-200 bg-white text-slate-700 hover:border-brand-300'}`}>
                <span className="text-xl">{m.emoji}</span>
                <span className="text-sm font-bold">{m.label}</span>
                <span className={`text-[11px] ${mode === m.id ? 'text-white/80' : 'text-muted'}`}>{m.hint}</span>
              </motion.button>
            ))}
          </div>
          <div className="mb-3 flex justify-end"><ListenButton text={text(blocks)} /></div>
          <AnimatePresence mode="wait">
            <motion.div key={mode} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              {mode === 'exam' ? (
                <ul className="space-y-3">
                  {blocks.map((b, i) => (
                    <li key={i} className="flex gap-3 rounded-2xl border-r-4 border-brand-500 bg-brand-50/60 px-4 py-3">
                      <CheckCircle2 size={18} className="mt-1 shrink-0 text-brand-600" />
                      <div><p className="leading-7 text-slate-800">{b.text}</p><Sources work={work} ids={b.sources} /></div>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="space-y-4">
                  {blocks.map((b, i) => (
                    <div key={i} className={i === 0 ? 'text-[17px]' : ''}>
                      <p className={`leading-8 text-slate-700 ${i === 0 ? 'first-letter:float-right first-letter:ml-2 first-letter:font-serif first-letter:text-5xl first-letter:font-bold first-letter:leading-none first-letter:text-brand-600' : ''}`}>{b.text}</p>
                      <Sources work={work} ids={b.sources} />
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </section>
        {work.context && <Card title="רקע היסטורי ומקור השם" icon={<Lightbulb size={19} className="text-amber-500" />} listen={text(work.context)}><Blocks work={work} blocks={work.context} /></Card>}
        {work.quotes.length > 0 && <Quotes work={work} />}
      </div>
      <div className="space-y-5">
        {work.authorBio && <Card title="על הסופר" icon={<Sparkles size={19} className="text-brand-600" />}><Blocks work={work} blocks={work.authorBio} /></Card>}
        <Notes work={work} />
      </div>
    </div>
  )
}

function Card({ title, icon, children, listen }: { title: string; icon?: ReactNode; children: ReactNode; listen?: string | string[] }) {
  return (
    <section className="card p-5 md:p-6">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold">{icon}{title}</h2>
        {listen && <ListenButton text={listen} />}
      </div>
      {children}
    </section>
  )
}

function Quotes({ work }: { work: Work }) {
  const [i, setI] = useState(0)
  const q = work.quotes[i]
  return (
    <section className="card relative overflow-hidden bg-gradient-to-br from-slate-900 to-indigo-950 p-6 text-white">
      <QuoteIcon className="absolute -left-2 -top-2 h-24 w-24 text-white/10" />
      <div className="mb-2 flex items-center justify-between"><h2 className="font-bold text-white/80">ציטוטים חשובים · {i + 1}/{work.quotes.length}</h2><ListenButton label="" text={`${q.text}. ${q.context}`} className="!bg-white/15 !text-white" /></div>
      <AnimatePresence mode="wait">
        <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
          <p className="font-serif text-2xl leading-10">"{q.text}"</p>
          <div className="mt-2 text-sm font-semibold text-amber-300">{q.speaker}</div>
          <p className="mt-1 text-sm text-white/75">{q.context}</p>
        </motion.div>
      </AnimatePresence>
      <div className="mt-4 flex justify-between">
        <button className="rounded-full bg-white/15 p-2" onClick={() => setI((i - 1 + work.quotes.length) % work.quotes.length)} aria-label="הקודם"><ChevronRight size={18} /></button>
        <button className="rounded-full bg-white/15 p-2" onClick={() => setI((i + 1) % work.quotes.length)} aria-label="הבא"><ChevronLeft size={18} /></button>
      </div>
    </section>
  )
}

function Notes({ work }: { work: Work }) {
  const notes = useLiveQuery(() => db.notes.where('workId').equals(work.id).reverse().sortBy('updatedAt'), [work.id], [])
  const [draft, setDraft] = useState('')
  const add = async () => {
    if (!draft.trim()) return
    await db.notes.add({ id: uid(), workId: work.id, text: draft.trim(), createdAt: Date.now(), updatedAt: Date.now() })
    setDraft('')
  }
  return (
    <Card title="ההערות שלי" icon={<StickyNote size={19} className="text-violet-500" />}>
      <textarea className="input min-h-20" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="רשום לעצמך משהו על היצירה…" />
      <button className="btn-primary mt-2 w-full" onClick={add} disabled={!draft.trim()}>שמור הערה</button>
      <ul className="mt-3 space-y-2">
        {notes.map((n) => (
          <li key={n.id} className="rounded-xl bg-violet-50/60 p-3 text-sm">
            <p className="whitespace-pre-wrap">{n.text}</p>
            <div className="mt-1 flex justify-between text-xs text-muted">
              {new Date(n.updatedAt).toLocaleDateString('he-IL')}
              <button className="text-rose-600" onClick={() => confirm('למחוק את ההערה?') && db.notes.delete(n.id)}>מחק</button>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  )
}

// ---------------------------------------------------------------- plot

function CivChart({ work, small = false }: { work: Work; small?: boolean }) {
  const arc = work.extras?.arc
  if (!arc) return null
  const W = 320, H = small ? 90 : 140, P = 8
  const pts = arc.map((a, i) => [P + (i * (W - 2 * P)) / (arc.length - 1), P + ((100 - a.civ) * (H - 2 * P)) / 100])
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ transform: 'scaleX(-1)' }} aria-label="מד התרבות לאורך הפרקים">
      <defs><linearGradient id="civ" x1="0" x2="1"><stop offset="0" stopColor="#10b981" /><stop offset=".5" stopColor="#f59e0b" /><stop offset="1" stopColor="#dc2626" /></linearGradient></defs>
      <motion.path d={`${d} L${W - P} ${H} L${P} ${H} Z`} fill="url(#civ)" opacity={0.15} initial={{ opacity: 0 }} whileInView={{ opacity: 0.15 }} viewport={{ once: true }} />
      <motion.path d={d} fill="none" stroke="url(#civ)" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ duration: 1.6, ease: 'easeInOut' }} />
      {pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={small ? 2.5 : 4} fill="#fff" stroke="#0f172a" strokeWidth={1.5} />)}
    </svg>
  )
}

function Plot({ work }: { work: Work }) {
  const arc = work.extras?.arc
  const [open, setOpen] = useState<number | null>(null)
  return (
    <div className="space-y-5">
      {arc && (
        <section className="card p-5">
          <div className="mb-1 flex items-center justify-between"><h2 className="text-lg font-bold">מד התרבות באי</h2><span className="text-xs text-muted">פרק 1 ← פרק 12</span></div>
          <p className="mb-2 text-sm text-muted">הקו מראה כמה "תרבות" נשארת בחבורה בכל פרק. ככה רואים את ההידרדרות במבט אחד.</p>
          <CivChart work={work} />
          <div className="mt-1 flex justify-between text-[11px] font-semibold"><span className="text-emerald-600">תרבות וסדר</span><span className="text-rose-600">פראות</span></div>
        </section>
      )}
      <div className="flex justify-end"><ListenButton text={work.chapters.map((c) => `פרק ${c.n}, ${c.title}. ${c.summary}`)} label="הקראת כל העלילה" /></div>
      <ol className="relative space-y-3 before:absolute before:bottom-4 before:right-[27px] before:top-4 before:w-1 before:rounded before:bg-gradient-to-b before:from-emerald-300 before:via-amber-300 before:to-rose-400">
        {work.chapters.map((c, i) => {
          const a = arc?.[i]
          const isOpen = open === c.n
          return (
            <Reveal key={c.n} delay={Math.min(i, 4) * 0.03}>
              <li className="relative">
                <button onClick={() => setOpen(isOpen ? null : c.n)} className="card flex w-full items-start gap-3 p-3 text-right transition hover:shadow-lg">
                  {a ? <SymbolArt id={a.art} size={56} className="relative z-[1]" /> : <span className="relative z-[1] grid h-14 w-14 place-items-center rounded-2xl bg-brand-600 font-bold text-white">{c.n}</span>}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs font-semibold text-muted">פרק {c.n}{a && <span className="chip bg-slate-100 !py-0">{a.label}</span>}</div>
                    <h3 className="font-bold">{c.title}</h3>
                    {a && <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100"><motion.div className="h-full rounded-full" style={{ background: a.civ > 60 ? '#10b981' : a.civ > 25 ? '#f59e0b' : '#e11d48' }} initial={{ width: 0 }} whileInView={{ width: `${Math.max(a.civ, 3)}%` }} viewport={{ once: true }} transition={{ duration: 0.8 }} /></div>}
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                          <p className="mt-2 leading-7 text-slate-700">{c.summary}</p>
                          <div className="mt-1 flex items-center justify-between" onClick={(e) => e.stopPropagation()}><Sources work={work} ids={c.sources} /><ListenButton label="" text={`פרק ${c.n}, ${c.title}. ${c.summary}`} /></div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                  <ChevronLeft size={18} className={`mt-4 shrink-0 text-slate-400 transition ${isOpen ? '-rotate-90' : ''}`} />
                </button>
              </li>
            </Reveal>
          )
        })}
      </ol>
    </div>
  )
}

// ---------------------------------------------------------------- characters

function Characters({ work }: { work: Work }) {
  const [sel, setSel] = useState<Character | null>(null)
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {work.characters.map((c, i) => (
          <motion.button key={c.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} whileHover={{ y: -4 }} whileTap={{ scale: 0.97 }}
            onClick={() => setSel(c)} className="card flex flex-col items-center p-4 text-center">
            <Avatar id={c.id} size={84} className="mb-2 shadow-md" />
            <div className="font-bold">{c.name}</div>
            <div className="text-xs text-muted">{c.role}</div>
            <div className="mt-2 line-clamp-2 rounded-xl bg-brand-50 px-2 py-1 text-xs font-medium text-brand-700">{c.represents}</div>
          </motion.button>
        ))}
      </div>
      {work.extras && <RelationMap work={work} onPick={(id) => setSel(work.characters.find((c) => c.id === id) ?? null)} />}
      <AnimatePresence>{sel && <CharacterSheet work={work} c={sel} onClose={() => setSel(null)} />}</AnimatePresence>
    </div>
  )
}

function CharacterSheet({ work, c, onClose }: { work: Work; c: Character; onClose: () => void }) {
  const rel = work.extras?.relations.filter((r) => r.a === c.id || r.b === c.id) ?? []
  const name = (id: string) => work.characters.find((x) => x.id === id)?.name ?? id
  return (
    <motion.div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 md:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div onClick={(e) => e.stopPropagation()} initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 60, opacity: 0 }} transition={{ type: 'spring', damping: 26, stiffness: 300 }}
        className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] shadow-2xl md:rounded-3xl">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200 md:hidden" />
        <div className="flex items-start gap-4">
          <Avatar id={c.id} size={88} className="shadow-lg" />
          <div className="flex-1">
            <h2 className="text-2xl font-extrabold">{c.name}</h2>
            <div className="text-sm text-muted">{c.role}</div>
            <div className="mt-2 inline-block rounded-xl bg-brand-50 px-3 py-1 text-sm font-semibold text-brand-700">מייצג: {c.represents}</div>
          </div>
          <button onClick={onClose} className="btn-ghost !p-2" aria-label="סגור"><X size={20} /></button>
        </div>
        <div className="mt-3"><ListenButton text={[`${c.name}. ${c.role}. מייצג: ${c.represents}.`, ...c.description.map((d) => d.text), c.development ?? '']} /></div>
        <div className="mt-4"><Blocks work={work} blocks={c.description} /></div>
        {c.development && <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-900"><b>איך הוא משתנה: </b>{c.development}</p>}
        {c.quote && <p className="mt-3 border-r-4 border-orange-300 pr-3 font-serif text-lg text-slate-700">{c.quote}</p>}
        {rel.length > 0 && (
          <div className="mt-4">
            <h3 className="mb-2 text-sm font-bold text-slate-500">קשרים</h3>
            <ul className="space-y-1.5">
              {rel.map((r, i) => { const other = r.a === c.id ? r.b : r.a; return (
                <li key={i} className="flex items-center gap-2 rounded-xl bg-slate-50 p-2 text-sm"><Avatar id={other} size={32} /><b>{name(other)}</b><span className={`chip ${r.kind === 'ally' ? 'bg-emerald-50 text-emerald-700' : r.kind === 'enemy' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700'}`}>{r.kind === 'ally' ? 'בעד' : r.kind === 'enemy' ? 'נגד' : 'מורכב'}</span><span className="text-slate-600">{r.label}</span></li>
              ) })}
            </ul>
          </div>
        )}
      </motion.div>
    </motion.div>
  )
}

function RelationMap({ work, onPick }: { work: Work; onPick: (id: string) => void }) {
  // fixed layout: Ralph's camp on the right, Jack's on the left
  const POS: Record<string, [number, number]> = { ralph: [250, 120], piggy: [330, 50], simon: [330, 190], twins: [250, 230], officer: [180, 40], jack: [110, 120], roger: [30, 50], littluns: [30, 200] }
  const rel = work.extras!.relations.filter((r) => POS[r.a] && POS[r.b])
  const color = { ally: '#10b981', enemy: '#e11d48', complex: '#f59e0b' }
  return (
    <section className="card p-5">
      <h2 className="mb-1 flex items-center gap-2 text-lg font-bold"><Network size={19} className="text-brand-600" /> מפת הכוחות</h2>
      <p className="mb-3 text-sm text-muted">ירוק: בעד. אדום: נגד. כתום: מורכב. לחץ על דמות לפרטים.</p>
      <svg viewBox="0 0 360 260" className="mx-auto w-full max-w-xl">
        <rect x="190" y="5" width="168" height="250" rx="20" fill="#eef2ff" />
        <rect x="2" y="5" width="168" height="250" rx="20" fill="#fef2f2" />
        <text x="345" y="248" fontSize="10" fill="#4f46e5" textAnchor="end" fontWeight="700">המחנה של ראלף</text>
        <text x="15" y="248" fontSize="10" fill="#dc2626" fontWeight="700">השבט של ג׳ק</text>
        {rel.map((r, i) => { const [x1, y1] = POS[r.a]; const [x2, y2] = POS[r.b]; return (
          <motion.line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={color[r.kind]} strokeWidth={3} strokeDasharray={r.kind === 'complex' ? '6 5' : undefined} strokeLinecap="round" initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ duration: 0.7, delay: i * 0.08 }} />
        ) })}
        {Object.entries(POS).map(([id, [x, y]]) => (
          <g key={id} transform={`translate(${x - 22} ${y - 22})`} className="cursor-pointer" onClick={() => onPick(id)}>
            <circle cx="22" cy="22" r="24" fill="#fff" />
            <foreignObject width="44" height="44"><Avatar id={id} size={44} /></foreignObject>
            <text x="22" y="58" fontSize="10" textAnchor="middle" fontWeight="700" fill="#1e1b4b">{work.characters.find((c) => c.id === id)?.name.split(' ')[0]}</text>
          </g>
        ))}
      </svg>
    </section>
  )
}

// ---------------------------------------------------------------- symbols

const KIND_LABEL = { symbol: 'סמלים', motif: 'מוטיבים', place: 'מקומות' }

function Symbols({ work }: { work: Work }) {
  const [kind, setKind] = useState<'symbol' | 'motif' | 'place'>('symbol')
  const [open, setOpen] = useState<string | null>(null)
  const list = work.motifs.filter((m) => m.kind === kind)
  return (
    <div>
      <div className="mb-4 flex gap-2">
        {(['symbol', 'motif', 'place'] as const).map((k) => (
          <button key={k} onClick={() => setKind(k)} className={`chip !px-4 !py-2 !text-sm transition ${kind === k ? 'bg-ink text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}>{KIND_LABEL[k]} · {work.motifs.filter((m) => m.kind === k).length}</button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {list.map((m, i) => {
          const isOpen = open === m.id
          return (
            <motion.div layout key={m.id} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.03 }} className={`card overflow-hidden ${isOpen ? 'sm:col-span-2' : ''}`}>
              <button onClick={() => setOpen(isOpen ? null : m.id)} className="flex w-full items-center gap-4 p-4 text-right">
                <SymbolArt id={m.id} size={isOpen ? 96 : 68} className="transition-all" />
                <div className="flex-1">
                  <h3 className="text-lg font-bold">{m.name}</h3>
                  <p className={`text-sm text-slate-600 ${isOpen ? '' : 'line-clamp-2'}`}>{m.meaning[0]?.text}</p>
                </div>
                <ChevronLeft size={18} className={`shrink-0 text-slate-400 transition ${isOpen ? '-rotate-90' : ''}`} />
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden">
                    <div className="border-t border-slate-100 p-4 pt-3">
                      <div className="mb-2 flex justify-end"><ListenButton label="" text={[m.name, ...m.meaning.map((x) => x.text)]} /></div>
                      <Blocks work={work} blocks={m.meaning.slice(1).length ? m.meaning.slice(1) : m.meaning} />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )
        })}
      </div>
      <p className="mt-4 text-sm text-muted">הבדל חשוב: <Link className="font-medium text-brand-600" to="/concepts#symbol">סמל</Link> שומר על משמעות קבועה, ו<Link className="font-medium text-brand-600" to="/concepts#motif">מוטיב</Link> חוזר לאורך היצירה ומשמעותו מתרחבת.</p>
    </div>
  )
}

// ---------------------------------------------------------------- themes

function Themes({ work }: { work: Work }) {
  const COLORS = ['from-rose-500 to-red-600', 'from-emerald-500 to-teal-600', 'from-indigo-500 to-violet-600', 'from-slate-700 to-slate-900', 'from-sky-500 to-cyan-600', 'from-amber-500 to-orange-600']
  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-2">
        {work.themes.map((t, i) => (
          <Reveal key={t.id} delay={(i % 2) * 0.05}>
            <section className="card h-full overflow-hidden">
              <div className={`bg-gradient-to-l ${COLORS[i % COLORS.length]} px-5 py-3 text-white`}><h3 className="text-lg font-bold">{t.name}</h3></div>
              <div className="p-5"><Blocks work={work} blocks={t.body} /></div>
            </section>
          </Reveal>
        ))}
      </div>
      <Card title="איך אפשר לקרוא את היצירה: 5 רבדים" icon={<Layers size={19} className="text-brand-600" />}>
        <div className="space-y-2">
          {work.interpretations.map((t) => (
            <details key={t.id} className="group rounded-2xl bg-slate-50 p-4 open:bg-brand-50/60">
              <summary className="flex cursor-pointer list-none items-center justify-between font-bold">{t.name}<ChevronLeft size={16} className="transition group-open:-rotate-90" /></summary>
              <div className="mt-2"><Blocks work={work} blocks={t.body} /></div>
            </details>
          ))}
        </div>
      </Card>
      {work.ending && <Card title="הסיום ופירושו" listen={text(work.ending)}><Blocks work={work} blocks={work.ending} /></Card>}
    </div>
  )
}

// ---------------------------------------------------------------- practice hub

function PracticeHub({ work }: { work: Work }) {
  const qs = work.questions
  const closed = qs.filter((q) => q.type !== 'open').length
  const open = qs.filter((q) => q.type === 'open' && !q.exam).length
  const exam = qs.filter((q) => q.type === 'open' && q.exam).length
  const tiles = [
    { to: `/practice?work=${work.id}&type=closed`, title: 'שאלות מהירות', sub: `${closed} אמריקאיות ונכון/לא נכון`, icon: <CheckCircle2 />, c: 'from-emerald-400 to-teal-600' },
    { to: `/practice?work=${work.id}&type=open`, title: 'שאלות פתוחות', sub: `${open} שאלות, עונים בכתב או בקול`, icon: <PenLine />, c: 'from-sky-400 to-indigo-600' },
    { to: `/practice?work=${work.id}&type=exam`, title: 'שאלות בגרות אמיתיות', sub: `${exam} שאלות ממבחנים של משרד החינוך`, icon: <GraduationCap />, c: 'from-orange-400 to-rose-600' },
    { to: `/oral?work=${work.id}`, title: 'תרגול בעל פה', sub: `${work.extras?.oral.length ?? 0} שאלות, מקליטים ומקבלים ציון`, icon: <Mic />, c: 'from-violet-500 to-fuchsia-600' },
    { to: `/exam?work=${work.id}`, title: 'סימולציית בגרות', sub: 'מבחן בזמן אמת', icon: <ClipboardList />, c: 'from-slate-700 to-slate-900' },
  ]
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map((t, i) => (
          <motion.div key={t.to} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} whileTap={{ scale: 0.97 }}>
            <Link to={t.to} className={`flex h-32 flex-col justify-between rounded-3xl bg-gradient-to-br ${t.c} p-5 text-white shadow-md transition hover:shadow-xl`}>
              <div className="flex items-center justify-between">{t.icon}<ArrowLeft size={18} /></div>
              <div><div className="text-lg font-extrabold">{t.title}</div><div className="text-sm text-white/85">{t.sub}</div></div>
            </Link>
          </motion.div>
        ))}
      </div>
      {work.flashcards.length > 0 && <Flashcards work={work} />}
    </div>
  )
}

function Flashcards({ work }: { work: Work }) {
  const [i, setI] = useState(0)
  const [flip, setFlip] = useState(false)
  const card = work.flashcards[i]
  const go = (d: number) => { setFlip(false); setTimeout(() => setI((i + d + work.flashcards.length) % work.flashcards.length), 150) }
  return (
    <section>
      <h2 className="mb-3 text-lg font-bold">כרטיסיות חזרה</h2>
      <div className="mx-auto max-w-xl [perspective:1200px]">
        <motion.button onClick={() => setFlip(!flip)} animate={{ rotateY: flip ? 180 : 0 }} transition={{ duration: 0.5 }} style={{ transformStyle: 'preserve-3d' }} className="relative block h-64 w-full">
          <div className="card absolute inset-0 flex flex-col items-center justify-center p-8 text-center [backface-visibility:hidden]">
            <div className="text-xs font-semibold text-muted">שאלה · {i + 1}/{work.flashcards.length}</div>
            <div className="mt-3 text-2xl font-bold">{card.front}</div>
            <div className="mt-4 flex items-center gap-1 text-sm text-brand-600"><RotateCw size={14} /> לחץ להפוך</div>
          </div>
          <div className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl bg-gradient-to-br from-brand-600 to-violet-700 p-8 text-center text-white shadow-lg [backface-visibility:hidden] [transform:rotateY(180deg)]">
            <div className="text-xs font-semibold text-white/70">תשובה</div>
            <div className="mt-3 text-lg leading-8">{card.back}</div>
          </div>
        </motion.button>
        <div className="mt-3 flex items-center justify-between">
          <button className="btn-ghost" onClick={() => go(-1)}>הקודם</button>
          <Sources work={work} ids={card.sources} />
          <button className="btn-primary" onClick={() => go(1)}>הבא</button>
        </div>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- assignment

function TaskTab({ work }: { work: Work }) {
  const task = work.extras!.task!
  const key = `task-table:${work.id}`
  const [row, setRow] = useState<Record<string, string>>({})
  const loaded = useRef(false)
  useEffect(() => { void getSetting<Record<string, string>>(key, {}).then((v) => { setRow(v); loaded.current = true }) }, [key])
  useEffect(() => { if (loaded.current) void setSetting(key, row) }, [key, row])
  const fields = [
    ['desc', 'תיאור קצר'], ['causes', 'הגורמים'], ['results', 'התוצאות'], ['meaning', 'המשמעויות'],
  ]
  const words = (row.essay ?? '').trim().split(/\s+/).filter(Boolean).length
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <div className="space-y-5 lg:col-span-2">
        <section className="card overflow-hidden">
          <div className="bg-gradient-to-l from-indigo-600 to-violet-600 p-5 text-white">
            <h2 className="text-xl font-extrabold">{task.title}</h2>
            {task.due && <div className="mt-1 text-sm text-white/85">מועד הגשה לפי המטלה: {task.due}</div>}
          </div>
          <div className="p-5">
            <p className="leading-7 text-slate-700">{task.summary}</p>
            <ol className="mt-4 space-y-2">
              {task.steps.map((s, i) => <li key={i} className="flex gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-600 text-xs font-bold text-white">{i + 1}</span><span className="text-slate-700">{s}</span></li>)}
            </ol>
            <div className="mt-3"><Sources work={work} ids={task.sources} /></div>
          </div>
        </section>
        <section className="card p-5">
          <h2 className="mb-1 text-lg font-bold">טבלת ההשוואה שלי</h2>
          <p className="mb-3 text-sm text-muted">נשמר אוטומטית במכשיר. אפשר להעתיק אחר כך ל-Word.</p>
          <div className="grid gap-3 md:grid-cols-2">
            <label className="text-sm font-semibold">האירוע או הדמות מהרומן
              <select className="input mt-1" value={row.book ?? ''} onChange={(e) => setRow({ ...row, book: e.target.value })}>
                <option value="">בחר…</option>{task.events.map((e) => <option key={e}>{e}</option>)}
              </select>
            </label>
            <label className="text-sm font-semibold">האירוע האקטואלי<input className="input mt-1" value={row.now ?? ''} onChange={(e) => setRow({ ...row, now: e.target.value })} placeholder="מה קרה, איפה ומתי" /></label>
          </div>
          <div className="mt-3 grid gap-3">
            {fields.map(([k, label]) => (
              <div key={k} className="grid gap-2 md:grid-cols-2">
                <label className="text-xs font-semibold text-slate-500">{label}: ברומן<textarea className="input mt-1 min-h-16" value={row[k + 'B'] ?? ''} onChange={(e) => setRow({ ...row, [k + 'B']: e.target.value })} /></label>
                <label className="text-xs font-semibold text-slate-500">{label}: באקטואליה<textarea className="input mt-1 min-h-16" value={row[k + 'N'] ?? ''} onChange={(e) => setRow({ ...row, [k + 'N']: e.target.value })} /></label>
              </div>
            ))}
          </div>
          <label className="mt-4 block text-sm font-semibold">הניתוח (כ-500 מילים)<textarea className="input mt-1 min-h-48" value={row.essay ?? ''} onChange={(e) => setRow({ ...row, essay: e.target.value })} /></label>
          <div className="mt-1 flex items-center justify-between text-sm"><span className={words >= 450 && words <= 600 ? 'font-semibold text-emerald-700' : 'text-muted'}>{words} מילים</span><Link to={`/practice?work=${work.id}&type=task`} className="text-brand-600">לקבל משוב על הניתוח ←</Link></div>
        </section>
      </div>
      <div className="space-y-5">
        <section className="card p-5">
          <h3 className="mb-3 font-bold">איך זה ייבדק</h3>
          {task.criteria.map((c) => (
            <div key={c.name} className="mb-3">
              <div className="flex justify-between text-sm font-semibold"><span>{c.name}</span><span className="text-brand-700">{c.weight}%</span></div>
              <div className="my-1 h-2 overflow-hidden rounded-full bg-slate-100"><motion.div className="h-full rounded-full bg-brand-500" initial={{ width: 0 }} animate={{ width: `${c.weight * 2.5}%` }} transition={{ duration: 0.8 }} /></div>
              <p className="text-xs text-muted">{c.desc}</p>
            </div>
          ))}
        </section>
        <section className="card p-5">
          <h3 className="mb-2 font-bold">טיפים מהמטלה</h3>
          <ul className="space-y-2 text-sm text-slate-700">{task.tips.map((t) => <li key={t} className="flex gap-2"><Sparkles size={15} className="mt-0.5 shrink-0 text-amber-500" />{t}</li>)}</ul>
        </section>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- sources

function SourcesTab({ work }: { work: Work }) {
  const originOf = useSourceOrigin(work)
  const uploads = useLiveQuery(() => db.files.where('workIds').equals(work.id).filter((f) => f.latest).toArray(), [work.id], [])
  const groups: { title: string; kinds: string[] }[] = [
    { title: 'סיכומים וניתוחים', kinds: ['summary', 'analysis', 'essay'] },
    { title: 'מצגות ואינפוגרפיקות', kinds: ['presentation', 'infographic'] },
    { title: 'דפי עבודה, מטלות ושאלות', kinds: ['worksheet', 'bagrut', 'lesson-plan'] },
    { title: 'סרטונים', kinds: ['video'] },
    { title: 'אחר', kinds: ['other'] },
  ]
  return (
    <div className="space-y-5">
      {work.videos.length > 0 && (
        <section>
          <h2 className="mb-3 flex items-center gap-2 text-lg font-bold"><Clapperboard size={19} /> סרטונים מהתיקייה</h2>
          <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-3 md:px-0">
            {work.videos.map((v) => (
              <a key={v.id} href={v.url} target="_blank" rel="noreferrer" className="card group w-56 shrink-0 overflow-hidden md:w-auto">
                <div className="relative grid h-28 place-items-center bg-gradient-to-br from-slate-800 to-indigo-900 text-white">
                  <div className="grid h-12 w-12 place-items-center rounded-full bg-white/20 backdrop-blur transition group-hover:scale-110"><Play size={22} /></div>
                </div>
                <div className="p-3"><div className="font-bold leading-tight">{v.title}</div><div className="mt-1 text-xs text-muted">{v.topic} · נפתח ב-Drive</div></div>
              </a>
            ))}
          </div>
        </section>
      )}

      <Card title={`קבצים שהעלית ל"${work.title}"`} icon={<FileText size={19} className="text-brand-600" />}>
        {uploads.length ? (
          <ul className="divide-y divide-slate-100">
            {uploads.map((f) => (
              <li key={f.id} className="flex items-center justify-between gap-2 py-2.5">
                <Link to={`/materials/${f.id}`} className="font-medium hover:text-brand-600">{f.name}</Link>
                <span className="flex gap-1.5"><span className="chip bg-slate-100">{DOC_KIND_LABEL[f.kind]}</span><OriginChip origin={f.origin} /></span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">עדיין לא העלית קבצים ליצירה הזו. ב<Link to="/materials" className="font-medium text-brand-600">החומרים שלי</Link> אפשר להעלות קבצים (גם מ-Google Drive), והם ישויכו לכאן אוטומטית.</p>
        )}
      </Card>

      <Card title="המקורות שעליהם בנוי העמוד" icon={<BookOpen size={19} className="text-emerald-600" />}>
        <p className="mb-3 text-sm text-muted">הקבצים מתיקיית ה-Drive "בעל זבוב – ויליאם גולדינג", מסודרים לפי סוג. לא כתוב בהם מי המחבר, ולכן הם מסומנים "מסמך שהועלה". אפשר לשנות את הסימון.</p>
        {groups.map((g) => {
          const list = work.sources.filter((s) => g.kinds.includes(s.kind))
          if (!list.length) return null
          return (
            <details key={g.title} className="group mb-2 rounded-2xl bg-slate-50 p-3 open:bg-white open:ring-1 open:ring-slate-200" open={g.kinds.includes('summary')}>
              <summary className="flex cursor-pointer list-none items-center justify-between font-bold">{g.title} <span className="flex items-center gap-2 text-sm font-normal text-muted">{list.length}<ChevronLeft size={15} className="transition group-open:-rotate-90" /></span></summary>
              <ul className="mt-2 divide-y divide-slate-100">
                {list.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <div className="min-w-0">
                      <a href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium hover:text-brand-600">{s.title} <ExternalLink size={12} /></a>
                      <div className="text-xs text-muted">{s.fileType.toUpperCase()}{s.note ? ` · ${s.note}` : ''}</div>
                    </div>
                    {s.origin === 'external' ? <OriginChip origin="external" /> : (
                      <select className="input !w-auto !py-1 !text-xs" value={originOf(s)} onChange={(e) => setSourceOrigin(work.id, s.id, e.target.value as Origin)}>
                        {(['uploaded', 'teacher', 'personal'] as Origin[]).map((o) => <option key={o} value={o}>{ORIGIN_LABEL[o]}</option>)}
                      </select>
                    )}
                  </li>
                ))}
              </ul>
            </details>
          )
        })}
      </Card>
      <p className="flex items-center gap-1 text-xs text-muted"><Trash2 size={12} /> מחיקת הערה או עמוד לימוד לא מוחקת אף קובץ מקורי.</p>
    </div>
  )
}
