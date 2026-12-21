import { useState, type ReactNode } from 'react'
import { BookMarked, ChevronDown, ExternalLink, Pause, Play, Volume2 } from 'lucide-react'
import { ORIGIN_LABEL, type Block, type Origin, type SourceDoc, type Work } from '../content/types'
import { useSourceOrigin } from '../lib/works'
import { reader } from '../lib/tts'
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

export function ListenButton({ text, label = 'הקראה' }: { text: string | string[]; label?: string }) {
  const st = useReader()
  if (!reader.supported) return null
  const mine = st.speaking
  return (
    <button
      className="btn-soft !px-3 !py-1.5"
      onClick={() => (mine && !st.paused ? reader.pause() : mine && st.paused ? reader.resume() : reader.play(text))}
      title="הקראה בקול"
    >
      {mine && !st.paused ? <Pause size={15} /> : mine ? <Play size={15} /> : <Volume2 size={15} />}
      {label}
    </button>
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

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string }[]; value: T; onChange: (t: T) => void }) {
  return (
    <div className="-mx-4 mb-5 overflow-x-auto px-4 md:mx-0 md:px-0">
      <div className="inline-flex gap-1 rounded-2xl bg-white p-1 shadow-sm ring-1 ring-slate-200/70">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => onChange(t.id)}
            className={`whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-semibold transition ${value === t.id ? 'bg-brand-600 text-white shadow' : 'text-slate-600 hover:bg-slate-100'}`}
          >
            {t.label}
          </button>
        ))}
      </div>
    </div>
  )
}
