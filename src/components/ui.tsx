import { useState, type ReactNode } from 'react'
import { BookMarked, ChevronDown, ExternalLink, Pause, Play, Volume2 } from 'lucide-react'
import { ORIGIN_LABEL, type Block, type Origin, type SourceDoc, type Work } from '../content/types'
import { useSourceOrigin } from '../lib/works'
import { motion } from 'motion/react'
import { reader, textKey } from '../lib/tts'
import { useReader } from './useReader'

export function PageHeader({ title, subtitle, icon, actions }: { title: string; subtitle?: string; icon?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="flex items-center gap-3">
        {icon && <div className="grid h-11 w-11 place-items-center rounded-2xl bg-brand-50 text-brand-600">{icon}</div>}
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">{title}</h1>
          {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function Empty({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-2 px-6 py-12 text-center">
      <div className="grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-400">{icon}</div>
      <h3 className="mt-1 text-lg font-bold">{title}</h3>
      {children && <div className="max-w-md text-sm text-muted">{children}</div>}
    </div>
  )
}

const ORIGIN_STYLE: Record<Origin | 'derived', string> = {
  teacher: 'bg-sky-50 text-sky-700',
  personal: 'bg-violet-50 text-violet-700',
  uploaded: 'bg-slate-100 text-slate-700',
  external: 'bg-amber-50 text-amber-700',
  ai: 'bg-orange-50 text-orange-700',
  derived: 'bg-emerald-50 text-emerald-700',
}

export function OriginChip({ origin }: { origin: Origin | 'derived' }) {
  return <span className={`chip ${ORIGIN_STYLE[origin]}`}>{origin === 'derived' ? 'מבוסס על החומרים שלך' : ORIGIN_LABEL[origin]}</span>
}

/** Shows which uploaded documents a block was written from. */
export function Sources({ work, ids }: { work: Work; ids: string[] }) {
  const [open, setOpen] = useState(false)
  const originOf = useSourceOrigin(work)
  const docs = ids.map((id) => work.sources.find((s) => s.id === id)).filter(Boolean) as SourceDoc[]
  if (!docs.length) return null
  return (
    <div className="mt-1.5">
      <button onClick={() => setOpen(!open)} className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-brand-600">
        <BookMarked size={13} /> {docs.length === 1 ? 'מקור אחד' : `${docs.length} מקורות`}
        <ChevronDown size={13} className={`transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <ul className="fade-in mt-1.5 space-y-1 rounded-xl bg-slate-50 p-2.5 text-xs">
          {docs.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-2">
              <OriginChip origin={originOf(d)} />
              {d.url ? (
                <a href={d.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-slate-700 hover:text-brand-600">
                  {d.title} <ExternalLink size={11} />
                </a>
              ) : (
                <span className="font-medium text-slate-700">{d.title}</span>
              )}
            </li>
          ))}
          <li className="pt-1 text-[11px] text-slate-400">הניסוח נכתב בזמן בניית האפליקציה על סמך המסמכים האלה. לפרטים המדויקים, פתח את המקור.</li>
        </ul>
      )}
    </div>
  )
}

export function Blocks({ work, blocks }: { work: Work; blocks: Block[] }) {
  return (
    <div className="space-y-4">
      {blocks.map((b, i) => (
        <div key={i}>
          <p className="leading-8 text-[15.5px] text-slate-700">{b.text}</p>
          <Sources work={work} ids={b.sources} />
        </div>
      ))}
    </div>
  )
}

export function ListenButton({ text, label = 'הקראה', className = '' }: { text: string | string[]; label?: string; className?: string }) {
  const st = useReader()
  if (!reader.supported) return null
  const key = textKey(text)
  const mine = st.speaking && st.key === key
  return (
    <button
      className={`btn-soft !px-3 !py-1.5 ${mine ? 'ring-2 ring-brand-300' : ''} ${className}`}
      // must stay synchronous: iOS only allows speech that starts inside the tap
      onClick={() => (mine && !st.paused ? reader.pause() : mine && st.paused ? reader.resume() : reader.play(text, key))}
      title="הקראה בקול"
    >
      {mine && !st.paused ? <Pause size={15} /> : mine ? <Play size={15} /> : <Volume2 size={15} />}
      {label}
      {mine && !st.paused && <span className="flex h-3 items-end gap-[2px]">{[0, 1, 2].map((i) => <span key={i} className="eq-bar w-[3px] rounded bg-brand-500" style={{ animationDelay: `${i * 0.15}s` }} />)}</span>}
    </button>
  )
}

/** Explains what to do when read-aloud is silent, and lets the user pick a voice. */
export function VoiceHelp({ compact = false }: { compact?: boolean }) {
  const st = useReader()
  const [, force] = useState(0)
  if (!reader.supported) return <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">הדפדפן הזה לא תומך בהקראה. באייפון, פתח את האפליקציה ב-Safari.</p>
  const has = reader.hasHebrewVoice()
  const voices = reader.hebrewVoices()
  const current = reader.preferredVoice()
  return (
    <div className={`rounded-2xl border border-slate-200 bg-white p-4 text-sm ${compact ? '' : 'shadow-sm'}`}>
      <div className="flex flex-wrap items-center gap-2">
        <button className="btn-primary !py-2" onClick={() => reader.play('שלום! אם אתה שומע אותי, ההקראה עובדת.', 'voice-test')}><Volume2 size={16} /> בדיקת קול</button>
        {voices.length > 1 && (
          <select className="input !w-auto !py-2" value={current?.voiceURI} onChange={(e) => { reader.setVoice(e.target.value); force((n) => n + 1) }}>
            {voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name}</option>)}
          </select>
        )}
        {has === false && <span className="chip bg-amber-50 text-amber-800">לא נמצא קול עברי</span>}
        {has && current && <span className="chip bg-emerald-50 text-emerald-700">קול: {current.name}</span>}
      </div>
      {st.error && <p className="mt-2 text-rose-700">{st.error}</p>}
      <details className="mt-3" open={has === false}>
        <summary className="cursor-pointer font-semibold text-slate-700">לא שומע כלום? 3 בדיקות</summary>
        <ol className="mt-2 list-decimal space-y-1 pr-5 text-slate-600">
          <li><b>מתג השקט:</b> באייפון ההקראה לא נשמעת כשהטלפון על שקט. הזז את המתג בצד (או כבה מצב שקט במרכז הבקרה) והגבר את עוצמת הקול.</li>
          <li><b>קול עברי:</b> הגדרות ← נגישות ← תוכן מוקרא ← קולות ← עברית ← הורד את "כרמית". אחר כך סגור ופתח את האפליקציה.</li>
          <li><b>Safari:</b> אם פתחת את האפליקציה מתוך אפליקציה אחרת (וואטסאפ, אינסטגרם), פתח אותה ב-Safari או מהמסך הבית.</li>
        </ol>
      </details>
    </div>
  )
}

/** Fades and lifts children in when they scroll into view. */
export function Reveal({ children, delay = 0, className = '' }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div className={className} initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-40px' }} transition={{ duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </motion.div>
  )
}

export function Ring({ value, size = 64, stroke = 7, color = '#4f46e5', label }: { value: number; size?: number; stroke?: number; color?: string; label?: string }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#e2e8f0" strokeWidth={stroke} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - (c * Math.min(value, 100)) / 100} className="transition-all duration-700" />
      </svg>
      <span className="absolute text-sm font-bold">{label ?? `${value}%`}</span>
    </div>
  )
}

export function Bar({ value, color = 'bg-brand-600' }: { value: number; color?: string }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
      <div className={`h-full rounded-full ${color} transition-all duration-700`} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  )
}

export function Tabs<T extends string>({ tabs, value, onChange, sticky = false }: { tabs: { id: T; label: string; icon?: ReactNode }[]; value: T; onChange: (t: T) => void; sticky?: boolean }) {
  return (
    <div className={`-mx-4 mb-5 overflow-x-auto px-4 md:mx-0 md:px-0 ${sticky ? 'sticky top-[calc(env(safe-area-inset-top)+57px)] z-10 bg-canvas/90 py-2 backdrop-blur' : ''}`} style={{ scrollbarWidth: 'none' }}>
      <div className="inline-flex gap-1 rounded-2xl bg-white p-1 shadow-sm ring-1 ring-slate-200/70">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => onChange(t.id)}
            className={`relative flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors ${value === t.id ? 'text-white' : 'text-slate-600 hover:bg-slate-100'}`}
          >
            {value === t.id && <motion.span layoutId={`tab-pill-${tabs[0].id}`} className="absolute inset-0 rounded-xl bg-brand-600 shadow" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
            <span className="relative flex items-center gap-1.5">{t.icon}{t.label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
