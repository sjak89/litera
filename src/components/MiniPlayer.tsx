import { Pause, Play, Repeat, SkipBack, SkipForward, Square } from 'lucide-react'
import { reader } from '../lib/tts'
import { useReader } from './useReader'

/** Floating read-aloud controls, visible on every page while reading. */
export function MiniPlayer() {
  const st = useReader()
  if (!st.speaking) return null
  return (
    <div className="fade-in fixed inset-x-3 bottom-20 z-30 mx-auto max-w-xl lg:bottom-6 lg:mr-64">
      <div className="card flex items-center gap-3 px-4 py-3">
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold text-brand-600">מקריא · משפט {st.index + 1} מתוך {st.total}</div>
          <div className="truncate text-sm text-slate-700">{reader.current()}</div>
        </div>
        <button className="btn-ghost !p-2" onClick={() => reader.back()} aria-label="אחורה"><SkipForward size={18} /></button>
        <button className="btn-ghost !p-2" onClick={() => reader.repeat()} aria-label="חזור על המשפט"><Repeat size={18} /></button>
        <button className="btn-primary !p-2.5" onClick={() => (st.paused ? reader.resume() : reader.pause())} aria-label={st.paused ? 'המשך' : 'השהה'}>
          {st.paused ? <Play size={18} /> : <Pause size={18} />}
        </button>
        <button className="btn-ghost !p-2" onClick={() => reader.next()} aria-label="קדימה"><SkipBack size={18} /></button>
        <button className="btn-ghost !p-2" onClick={() => reader.stop()} aria-label="עצור"><Square size={16} /></button>
      </div>
    </div>
  )
}
