import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useLocation } from 'react-router-dom'
import { Bell, Bot, CalendarDays, Mic, Database, Download, HardDrive, Library, Settings as SettingsIcon, ShieldCheck, Upload } from 'lucide-react'
import { db, getSetting, requestPersistentStorage, setSetting, uid } from '../db/db'
import { setGeminiStatus } from '../lib/ai'
import { createPushBundle, pushSupport, repoSecretsUrl, testLocalNotification } from '../lib/push'
import { DEFAULT_MODELS, getAIConfig, getProvider, pickGeminiModel, saveAIConfig, type AIConfig, type ProviderId } from '../lib/ai'
import { exportBackup, importBackup } from '../lib/backup'
import { getSTTConfig, saveSTTConfig, type STTConfig } from '../lib/stt'
import { GENRE_LABEL, type Genre, type Work } from '../content/types'
import { PageHeader } from '../components/ui'

export default function Settings() {
  const { hash } = useLocation()
  useEffect(() => { if (hash) setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' }), 150) }, [hash])
  return (
    <div className="fade-in space-y-5">
      <PageHeader icon={<SettingsIcon />} title="הגדרות" />
      <PlanSettings />
      <BackupSettings />
      <ReminderSettings />
      <AISettings />
      <STTSettings />
      <WorksSettings />
      <StorageInfo />
    </div>
  )
}

function Card({ id, icon, title, children }: { id: string; icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return <section id={id} className="card scroll-mt-24 p-5"><h2 className="mb-4 flex items-center gap-2 text-lg font-bold"><span className="text-brand-600">{icon}</span>{title}</h2>{children}</section>
}

function PlanSettings() {
  const [exam, setExam] = useState('')
  const [minutes, setMinutes] = useState(30)
  const [goal, setGoal] = useState(10)
  const [saved, setSaved] = useState(false)
  useEffect(() => { void (async () => { setExam((await getSetting<string | null>('examDate', null)) ?? ''); setMinutes(await getSetting('minutesPerDay', 30)); setGoal(await getSetting('dailyGoal', 10)) })() }, [])
  const save = async () => { await setSetting('examDate', exam || null); await setSetting('minutesPerDay', minutes); await setSetting('dailyGoal', goal); setSaved(true); setTimeout(() => setSaved(false), 2000) }
  return (
    <Card id="plan" icon={<CalendarDays />} title="תוכנית לימוד ויעדים">
      <div className="grid gap-3 sm:grid-cols-3">
        <label><span className="mb-1 block text-sm font-semibold">תאריך הבגרות</span><input type="date" className="input" value={exam} onChange={(e) => setExam(e.target.value)} /></label>
        <label><span className="mb-1 block text-sm font-semibold">זמן לימוד ביום (דקות)</span><input type="number" min={10} max={240} className="input" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} /></label>
        <label><span className="mb-1 block text-sm font-semibold">יעד יומי (שאלות)</span><input type="number" min={1} max={100} className="input" value={goal} onChange={(e) => setGoal(Number(e.target.value))} /></label>
      </div>
      <button className="btn-primary mt-4" onClick={save}>{saved ? 'נשמר ✓' : 'שמירה'}</button>
    </Card>
  )
}

function BackupSettings() {
  const last = useLiveQuery(() => getSetting<number | null>('lastBackupAt', null))
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const doExport = async () => {
    setBusy(true)
    try {
      const blob = await exportBackup()
      const name = `litera-backup-${new Date().toISOString().slice(0, 10)}.zip`
      const file = new File([blob], name, { type: 'application/zip' })
      // On iPhone the share sheet lets you save to Files / iCloud Drive.
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: 'גיבוי LITERA' }).catch(() => {})
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000) }
      setMsg('הגיבוי נוצר.')
    } catch (e) { setMsg('שגיאה: ' + (e instanceof Error ? e.message : e)) } finally { setBusy(false) }
  }
  const doImport = async (f: File) => {
    const replace = confirm('לשחזר במצב "החלפה"? \n\nאישור = מחיקת כל מה שיש עכשיו במכשיר והחלפה בגיבוי.\nביטול = מיזוג: רק מוסיף מה שחסר, בלי למחוק כלום.')
    if (replace && !confirm('בטוח? כל החומרים וההתקדמות הנוכחיים במכשיר יימחקו ויוחלפו.')) return
    setBusy(true)
    try { const r = await importBackup(f, replace ? 'replace' : 'merge'); setMsg(`השחזור הושלם: ${r.added} פריטים נוספו, ${r.skipped} כבר היו קיימים.`) } catch (e) { setMsg('שגיאה: ' + (e instanceof Error ? e.message : e)) } finally { setBusy(false) }
  }
  const days = last ? Math.floor((Date.now() - last) / 864e5) : null
  return (
    <Card id="backup" icon={<Database />} title="גיבוי והעברה בין מכשירים">
      <p className="text-sm text-muted">כל המידע שמור רק במכשיר הזה. הגיבוי יוצר קובץ אחד עם כל החומרים, ההערות וההתקדמות. כדי להעביר לטלפון או למחשב, שמור את הקובץ (למשל ב-iCloud Drive) ושחזר אותו במכשיר השני.</p>
      <p className={`mt-2 text-sm font-medium ${days === null || days > 7 ? 'text-amber-700' : 'text-emerald-700'}`}>{days === null ? 'עוד לא עשית גיבוי.' : days === 0 ? 'גיבוי אחרון: היום' : `גיבוי אחרון: לפני ${days} ימים`}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button className="btn-primary" onClick={doExport} disabled={busy}><Download size={16} /> יצירת גיבוי</button>
        <button className="btn-soft" onClick={() => input.current?.click()} disabled={busy}><Upload size={16} /> שחזור מגיבוי</button>
        <input ref={input} type="file" accept=".zip" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void doImport(f); e.target.value = '' }} />
      </div>
      {msg && <p className="mt-3 text-sm">{msg}</p>}
      <p className="mt-2 text-xs text-muted">מפתח ה-AI לא נשמר בקובץ הגיבוי.</p>
    </Card>
  )
}

const CLAUDE_MODELS = [
  { id: 'claude-opus-5-5', label: 'Claude Opus 5.5', note: 'הכי חכם. בערך 10 אגורות לשאלה' },
  { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5', note: 'מהיר וזול יותר. בערך 5 אגורות לשאלה' },
  { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5', note: 'הכי זול. פחות מאגורה לשאלה' },
]

function AISettings() {
  const [c, setC] = useState<AIConfig | null>(null)
  const [test, setTest] = useState('')
  useEffect(() => { void getAIConfig().then(setC) }, [])
  if (!c) return null
  const set = (p: Partial<AIConfig>) => setC({ ...c, ...p })
  const choose = (provider: ProviderId) => { setTest(''); set({ provider, apiKey: provider === c.provider ? c.apiKey : '', model: provider === c.provider ? c.model : DEFAULT_MODELS[provider] }) }
  const check = async () => {
    let cfg = c
    setTest('בודק…')
    setGeminiStatus((m) => setTest('בודק… ' + m))
    try {
      if (cfg.provider === 'gemini') { cfg = { ...cfg, model: await pickGeminiModel(cfg.apiKey) }; setC(cfg) }
      await saveAIConfig(cfg)
      const p = getProvider(cfg)
      if (!p) return setTest('חסר מפתח.')
      const r = await p.chat('ענה במשפט אחד קצר בעברית.', [{ role: 'user', content: 'תגיד שלום לתלמיד שמתכונן לבגרות בספרות.' }])
      setTest(`✓ מחובר${cfg.provider === 'gemini' ? ` (${cfg.model})` : ''}! ` + r.slice(0, 80))
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e)
      // The key itself was accepted; only Google's servers are busy right now.
      if (cfg.provider === 'gemini' && cfg.model && /עמוסים|מכסה/.test(m)) setTest(`✓ המפתח תקין ונשמר (${cfg.model}). ${m}`)
      else setTest('החיבור נכשל: ' + m)
    }
    finally { setGeminiStatus(null) }
  }
  const P = c.provider
  const options: [ProviderId, string, string, string][] = [
    ['gemini', 'Gemini של Google', 'חינם, בלי כרטיס אשראי. מקשיב להקלטה עצמה ובודק גם איך דיברת.', 'מומלץ'],
    ['anthropic', 'Claude', 'הכי מדויק בעברית ובניתוח ספרותי. בתשלום לפי שימוש, חשבון API נפרד.', ''],
    ['none', 'בלי AI', 'הכול עובד, עם ציון משוער במכשיר.', ''],
  ]
  return (
    <Card id="ai" icon={<Bot />} title="חיבור AI (מורה ובודק תשובות)">
      <p className="mb-3 text-sm text-muted">כשמחברים AI, המורה האישי עונה בשפה חופשית, וכל תשובה בכתב או בעל פה נבדקת אוטומטית לפי מחוון ומקבלת ציון מדויק ומה להוסיף.</p>
      <div className="grid gap-2 sm:grid-cols-3">
        {options.map(([id, t, d, badge]) => (
          <button key={id} onClick={() => choose(id)} className={`relative rounded-2xl border-2 p-3 text-right transition ${P === id ? 'border-brand-500 bg-brand-50' : 'border-slate-200 hover:border-slate-300'}`}>
            {badge && <span className="chip absolute -top-2.5 left-3 bg-emerald-500 text-white">{badge}</span>}
            <div className="font-bold">{t}</div><div className="text-xs text-muted">{d}</div>
          </button>
        ))}
      </div>

      {P === 'gemini' && (
        <div className="mt-4 space-y-3">
          <ol className="list-decimal space-y-1 rounded-2xl bg-emerald-50/70 p-4 pr-8 text-sm text-slate-700">
            <li>היכנס ל-<a className="font-semibold text-emerald-700 underline" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">aistudio.google.com/apikey</a> עם חשבון Google פרטי (חשבון בית ספר לפעמים חסום).</li>
            <li>לחץ Create API key. לא צריך להוסיף אמצעי תשלום, ואז זה נשאר חינם.</li>
            <li>העתק את המפתח, הדבק כאן ולחץ "חיבור ובדיקה".</li>
          </ol>
          <label className="block"><span className="mb-1 block text-sm font-semibold">מפתח API של Gemini</span><input className="input" dir="ltr" type="password" value={c.apiKey} onChange={(e) => set({ apiKey: e.target.value.trim() })} placeholder="AIza…" autoComplete="off" /></label>
          <p className="text-xs text-muted">במסלול החינמי יש מכסה יומית של בקשות (מספיקה לתרגול של תלמיד), ו-Google רשאית להשתמש בתוכן הבקשות לשיפור המוצרים שלה. לכן לא כדאי להקליט פרטים אישיים. המפתח נשמר רק במכשיר הזה ולא נכנס לגיבוי.</p>
        </div>
      )}

      {P === 'anthropic' && (
        <div className="mt-4 space-y-3">
          <ol className="list-decimal space-y-1 rounded-2xl bg-brand-50/60 p-4 pr-8 text-sm text-slate-700">
            <li>היכנס ל-<a className="font-semibold text-brand-700 underline" href="https://console.anthropic.com/settings/keys" target="_blank" rel="noreferrer">console.anthropic.com</a> (חשבון נפרד מהמנוי ל-Claude, אפשר להתחבר עם אותו מייל).</li>
            <li>ב-Billing הוסף אמצעי תשלום וטען סכום קטן (למשל 5 דולר). אפשר להגדיר תקרת הוצאה.</li>
            <li>ב-API Keys לחץ Create Key, העתק את המפתח והדבק כאן.</li>
          </ol>
          <label className="block"><span className="mb-1 block text-sm font-semibold">מפתח API</span><input className="input" dir="ltr" type="password" value={c.apiKey} onChange={(e) => set({ apiKey: e.target.value.trim() })} placeholder="sk-ant-…" autoComplete="off" /></label>
          <div>
            <span className="mb-1 block text-sm font-semibold">מודל</span>
            <div className="grid gap-2 sm:grid-cols-3">
              {CLAUDE_MODELS.map((m) => (
                <button key={m.id} onClick={() => set({ model: m.id })} className={`rounded-2xl border-2 p-3 text-right transition ${(c.model || DEFAULT_MODELS.anthropic) === m.id ? 'border-brand-500 bg-brand-50' : 'border-slate-200'}`}>
                  <div className="font-bold">{m.label}</div><div className="text-xs text-muted">{m.note}</div>
                </button>
              ))}
            </div>
          </div>
          <p className="text-xs text-muted">Claude לא מקשיב להקלטה עצמה: הוא בודק את התמלול. המפתח נשמר רק במכשיר הזה. המחירים משוערים, לפי מחירון Anthropic.</p>
        </div>
      )}

      {P === 'openai-compatible' && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label><span className="mb-1 block text-sm font-semibold">מודל</span><input className="input" dir="ltr" value={c.model} onChange={(e) => set({ model: e.target.value })} /></label>
          <label><span className="mb-1 block text-sm font-semibold">כתובת השרת</span><input className="input" dir="ltr" value={c.baseUrl} onChange={(e) => set({ baseUrl: e.target.value })} /></label>
          <label className="sm:col-span-2"><span className="mb-1 block text-sm font-semibold">מפתח API</span><input className="input" dir="ltr" type="password" value={c.apiKey} onChange={(e) => set({ apiKey: e.target.value })} autoComplete="off" /></label>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {P !== 'none' && <button className="btn-primary" onClick={check} disabled={!c.apiKey}>חיבור ובדיקה</button>}
        {P === 'none' && <button className="btn-soft" onClick={async () => { await saveAIConfig(c); setTest('נשמר. האפליקציה עובדת בלי AI.') }}>שמירה</button>}
        {P !== 'openai-compatible' && <button className="btn-ghost text-xs" onClick={() => choose('openai-compatible')}>ספק אחר (מתקדם)</button>}
      </div>
      <p className="mt-3 text-[11px] text-slate-400" dir="ltr">LITERA build {__BUILD__}</p>
      {test && <p className={`mt-2 text-sm ${test.startsWith('✓') ? 'font-semibold text-emerald-700' : ''}`}>{test}</p>}
    </Card>
  )
}

function STTSettings() {
  const [c, setC] = useState<STTConfig | null>(null)
  const [msg, setMsg] = useState('')
  useEffect(() => { void getSTTConfig().then(setC) }, [])
  if (!c) return null
  return (
    <Card id="stt" icon={<Mic />} title="זיהוי דיבור (לתרגול בעל פה)">
      <div className="grid gap-2 sm:grid-cols-2">
        {([['device', 'זיהוי מובנה של המכשיר', 'חינם. עובד ב-Safari באייפון וב-Chrome. צריך אינטרנט.'], ['cloud', 'שירות תמלול', 'מדויק יותר בעברית. עם מפתח OpenAI שלך, כ-2 אגורות לדקה.']] as const).map(([k, t, d]) => (
          <button key={k} onClick={() => setC({ ...c, mode: k })} className={`rounded-2xl border-2 p-3 text-right ${c.mode === k ? 'border-brand-500 bg-brand-50' : 'border-slate-200'}`}><div className="font-bold">{t}</div><div className="text-xs text-muted">{d}</div></button>
        ))}
      </div>
      {c.mode === 'cloud' && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="sm:col-span-2"><span className="mb-1 block text-sm font-semibold">מפתח API</span><input className="input" dir="ltr" type="password" value={c.apiKey} onChange={(e) => setC({ ...c, apiKey: e.target.value.trim() })} autoComplete="off" /></label>
          <label><span className="mb-1 block text-sm font-semibold">מודל</span><input className="input" dir="ltr" value={c.model} onChange={(e) => setC({ ...c, model: e.target.value })} /></label>
          <label><span className="mb-1 block text-sm font-semibold">כתובת</span><input className="input" dir="ltr" value={c.baseUrl} onChange={(e) => setC({ ...c, baseUrl: e.target.value })} /></label>
        </div>
      )}
      <button className="btn-primary mt-3" onClick={async () => { await saveSTTConfig(c); setMsg('נשמר.') }}>שמירה</button>
      {msg && <span className="mr-2 text-sm">{msg}</span>}
      <p className="mt-2 text-xs text-muted">אם חיברת את Gemini, הוא מקשיב להקלטה עצמה ומתקן את התמלול, כך שהזיהוי כאן משמש רק לתצוגה בזמן שאתה מדבר.</p>
    </Card>
  )
}

function ReminderSettings() {
  const [time, setTime] = useState('18:00')
  useEffect(() => { void getSetting('reminderTime', '18:00').then(setTime) }, [])
  const appUrl = location.href.split('#')[0]
  const start = () => { const d = new Date(); const [h, m] = time.split(':').map(Number); d.setHours(h, m, 0, 0); if (d < new Date()) d.setDate(d.getDate() + 1); return d }
  const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const ics = () => {
    void setSetting('reminderTime', time)
    const s = start(), e = new Date(s.getTime() + 20 * 60000)
    const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//LITERA//HE', 'BEGIN:VEVENT', `UID:litera-daily-${Date.now()}@litera`, `DTSTAMP:${fmt(new Date())}`, `DTSTART:${fmt(s)}`, `DTEND:${fmt(e)}`, 'RRULE:FREQ=DAILY', 'SUMMARY:📚 LITERA – 20 דקות תרגול לבגרות', `DESCRIPTION:פתח את LITERA ותרגל: ${appUrl}`, `URL:${appUrl}`, 'BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY', 'DESCRIPTION:הגיע הזמן לתרגל ספרות!', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')
    const blob = new Blob([body], { type: 'text/calendar' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'litera-reminder.ics'; a.click()
  }
  const g = () => { const s = start(), e = new Date(s.getTime() + 20 * 60000); void setSetting('reminderTime', time); return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent('📚 LITERA – 20 דקות תרגול לבגרות')}&details=${encodeURIComponent(appUrl)}&dates=${fmt(s)}/${fmt(e)}&recur=${encodeURIComponent('RRULE:FREQ=DAILY')}` }
  return (
    <Card id="reminder" icon={<Bell />} title="תזכורת יומית לתרגל">
      <div className="mb-4"><label><span className="mb-1 block text-sm font-semibold">באיזו שעה?</span><input type="time" className="input !w-36" value={time} onChange={(e) => setTime(e.target.value)} /></label></div>
      <PushSetup time={time} />
      <details className="mt-4 rounded-2xl bg-slate-50 p-4">
        <summary className="cursor-pointer text-sm font-bold">דרך פשוטה יותר: תזכורת ביומן</summary>
        <p className="my-2 text-sm text-muted">אירוע יומי ביומן שמקפיץ התראה. לא דורש הגדרה ב-GitHub.</p>
        <div className="flex flex-wrap gap-2">
          <button className="btn-soft" onClick={ics}><Bell size={16} /> הוסף ליומן של האייפון</button>
          <a className="btn-ghost" href={g()} target="_blank" rel="noreferrer">או ליומן Google</a>
        </div>
      </details>
    </Card>
  )
}

function PushSetup({ time }: { time: string }) {
  const [value, setValue] = useState('')
  const [err, setErr] = useState('')
  const [copied, setCopied] = useState(false)
  const support = pushSupport()
  const secrets = repoSecretsUrl()
  const actions = secrets?.replace('/settings/secrets/actions/new', '/actions/workflows/remind.yml')
  if (support === 'not-installed') return <p className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">התראות באייפון עובדות רק כשפותחים את LITERA מהאייקון במסך הבית (iOS 16.4 ומעלה). פתח את האפליקציה משם וחזור לכאן.</p>
  if (support === 'unsupported') return <p className="rounded-2xl bg-slate-50 p-3 text-sm text-slate-600">הדפדפן הזה לא תומך בהתראות. אפשר להשתמש בתזכורת ביומן למטה.</p>
  const on = async () => {
    setErr('')
    try { setValue(await createPushBundle(time)); void setSetting('reminderTime', time) } catch (e) { setErr(e instanceof Error ? e.message : String(e)) }
  }
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">התראה אמיתית לטלפון כל יום, עם "האתגר של היום". השליחה נעשית בחינם דרך GitHub, שכבר מאחסן את האפליקציה. הגדרה חד-פעמית של שתי דקות.</p>
      {!value ? (
        <button className="btn-primary" onClick={on}><Bell size={16} /> שלב 1: הפעל התראות</button>
      ) : (
        <ol className="list-decimal space-y-3 rounded-2xl bg-brand-50/60 p-4 pr-8 text-sm">
          <li>
            <b>העתק את הקוד הזה</b> (הוא נוצר במכשיר שלך ומשמש רק לשליחת ההתראות אליו):
            <textarea readOnly dir="ltr" className="input mt-1 h-20 font-mono text-[10px]" value={value} onFocus={(e) => e.target.select()} />
            <button className="btn-soft mt-1 !py-1.5" onClick={async () => { await navigator.clipboard.writeText(value); setCopied(true) }}>{copied ? '✓ הועתק' : 'העתק'}</button>
          </li>
          <li>
            {secrets ? <a className="font-semibold text-brand-700 underline" href={secrets} target="_blank" rel="noreferrer">פתח את GitHub</a> : 'פתח ב-GitHub את המאגר של האפליקציה ← Settings ← Secrets and variables ← Actions ← New repository secret'}.
            {' '}ב-Name כתוב <code dir="ltr" className="rounded bg-white px-1">LITERA_PUSH</code>, ב-Secret הדבק את הקוד, ולחץ Add secret. (אם כבר קיים, לחץ עליו ← Update.)
          </li>
          <li>
            לבדיקה: {actions ? <a className="font-semibold text-brand-700 underline" href={actions} target="_blank" rel="noreferrer">Daily reminder</a> : 'Actions ← Daily reminder'} ← Run workflow. תוך דקה אמורה להגיע התראה.
          </li>
        </ol>
      )}
      {value && <button className="btn-ghost text-xs" onClick={() => void testLocalNotification()}>הצג התראה לדוגמה עכשיו</button>}
      {err && <p className="text-sm text-rose-700">{err}</p>}
      <p className="text-xs text-muted">שינוי שעה: בחר שעה חדשה, הפעל שוב ועדכן את הקוד ב-GitHub. ההתראה מגיעה בטווח של עד חצי שעה מהשעה שבחרת. אם לא נוגעים במאגר 60 יום, GitHub משהה את התזכורות ושולח מייל עם כפתור להפעלה מחדש.</p>
    </div>
  )
}

function WorksSettings() {
  const custom = useLiveQuery(() => db.customWorks.toArray(), [], [])
  const [f, setF] = useState({ title: '', author: '', genre: 'poetry' as Genre, literature: 'hebrew' as 'hebrew' | 'world', tagline: '', aliases: '' })
  const add = async () => {
    if (!f.title.trim() || !f.author.trim()) return
    const id = 'w-' + uid().slice(0, 8)
    const empty = { short: [], detailed: [], simple: [], exam: [], deep: [] }
    const work: Work = { id, title: f.title.trim(), author: f.author.trim(), genre: f.genre, literature: f.literature, tagline: f.tagline.trim() || 'עמוד לימוד חדש. החומרים שתעלה ישויכו לכאן.', aliases: [f.title.trim(), ...f.aliases.split(',').map((s) => s.trim()).filter(Boolean)], coverColor: ['from-sky-500 to-indigo-600', 'from-orange-400 to-rose-500', 'from-violet-500 to-fuchsia-600', 'from-teal-400 to-cyan-600'][custom.length % 4], explanations: empty, chapters: [], characters: [], motifs: [], themes: [], interpretations: [], quotes: [], questions: [], flashcards: [], videos: [], sources: [] }
    await db.customWorks.add({ id, work, createdAt: Date.now() })
    setF({ ...f, title: '', author: '', tagline: '', aliases: '' })
  }
  return (
    <Card id="works" icon={<Library />} title="ניהול יצירות">
      <p className="mb-3 text-sm text-muted">יצירה חדשה מקבלת עמוד משלה, וקבצים שתעלה עליה ישויכו אליה אוטומטית לפי השם והמילים שתכתוב כאן. אין צורך לשנות קוד.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <input className="input" placeholder="שם היצירה" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
        <input className="input" placeholder="שם היוצר/ת" value={f.author} onChange={(e) => setF({ ...f, author: e.target.value })} />
        <select className="input" value={f.genre} onChange={(e) => setF({ ...f, genre: e.target.value as Genre })}>{Object.entries(GENRE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <select className="input" value={f.literature} onChange={(e) => setF({ ...f, literature: e.target.value as 'hebrew' | 'world' })}><option value="hebrew">ספרות עברית</option><option value="world">ספרות עולם</option></select>
        <input className="input sm:col-span-2" placeholder="משפט תיאור קצר (לא חובה)" value={f.tagline} onChange={(e) => setF({ ...f, tagline: e.target.value })} />
        <input className="input sm:col-span-2" placeholder="מילים לזיהוי אוטומטי, מופרדות בפסיקים (שמות דמויות למשל)" value={f.aliases} onChange={(e) => setF({ ...f, aliases: e.target.value })} />
      </div>
      <button className="btn-primary mt-3" onClick={add} disabled={!f.title.trim() || !f.author.trim()}>הוספת יצירה</button>
      {custom.length > 0 && (
        <ul className="mt-4 divide-y divide-slate-100 text-sm">
          {custom.map((c) => <li key={c.id} className="flex items-center justify-between py-2"><span><b>{c.work.title}</b> · {c.work.author}</span><button className="text-rose-600" onClick={() => confirm(`למחוק את עמוד היצירה "${c.work.title}"? הקבצים ששויכו אליה לא יימחקו.`) && db.customWorks.delete(c.id)}>מחיקה</button></li>)}
        </ul>
      )}
    </Card>
  )
}

function StorageInfo() {
  const [est, setEst] = useState<{ usage?: number; quota?: number }>({})
  const [persisted, setPersisted] = useState<boolean | null>(null)
  useEffect(() => { void navigator.storage?.estimate?.().then(setEst); void navigator.storage?.persisted?.().then(setPersisted) }, [])
  const mb = (n?: number) => (n ? `${(n / 1e6).toFixed(0)}MB` : '—')
  return (
    <Card id="storage" icon={<HardDrive />} title="אחסון במכשיר">
      <p className="text-sm">בשימוש: <b>{mb(est.usage)}</b> מתוך כ-{mb(est.quota)} זמינים.</p>
      <p className="mt-1 flex items-center gap-1.5 text-sm">{persisted ? <><ShieldCheck size={16} className="text-emerald-600" /> האחסון מוגן ממחיקה אוטומטית.</> : <>האחסון עדיין לא מוגן. <button className="font-semibold text-brand-600" onClick={async () => setPersisted(await requestPersistentStorage())}>בקש הגנה</button></>}</p>
      <p className="mt-2 text-xs text-muted">באייפון, הוסף את האפליקציה למסך הבית ועשה גיבוי מדי פעם. iOS עלול למחוק נתונים של אתרים שלא נפתחו זמן רב.</p>
    </Card>
  )
}
