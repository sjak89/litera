// Learning statistics, computed only from what the student actually did.
import type { Attempt, Visit } from '../db/db'
import type { Work } from '../content/types'

export const SECTIONS = ['overview', 'plot', 'characters', 'symbols', 'themes', 'quotes', 'questions'] as const
export const SECTION_LABEL: Record<string, string> = {
  overview: 'סקירה', plot: 'עלילה', characters: 'דמויות', symbols: 'סמלים ומוטיבים', themes: 'נושאים ופרשנות', quotes: 'ציטוטים', questions: 'שאלות בגרות', sources: 'מקורות', videos: 'סרטונים', flashcards: 'כרטיסיות',
}

const day = (t: number) => new Date(t).toLocaleDateString('en-CA')

export function streak(attempts: Attempt[], visits: Visit[], now = Date.now()): number {
  const days = new Set([...attempts.map((a) => day(a.at)), ...visits.map((v) => day(v.at))])
  let s = 0
  const d = new Date(now)
  // today doesn't break the streak if nothing was done yet
  if (!days.has(day(d.getTime()))) d.setDate(d.getDate() - 1)
  while (days.has(day(d.getTime()))) {
    s++
    d.setDate(d.getDate() - 1)
  }
  return s
}

export function workProgress(work: Work, visits: Visit[], attempts: Attempt[]): number {
  const seen = new Set(visits.filter((v) => v.workId === work.id).map((v) => v.section))
  const sectionShare = SECTIONS.filter((s) => seen.has(s)).length / SECTIONS.length
  const answered = new Set(attempts.filter((a) => a.workId === work.id && (a.correct || (a.score ?? 0) >= 0.6)).map((a) => a.questionId))
  const qShare = work.questions.length ? answered.size / work.questions.length : 0
  return Math.round((sectionShare * 0.5 + qShare * 0.5) * 100)
}

export function accuracy(attempts: Attempt[]): number | null {
  const graded = attempts.filter((a) => a.correct !== null || a.score !== undefined)
  if (!graded.length) return null
  const sum = graded.reduce((acc, a) => acc + (a.score ?? (a.correct ? 1 : 0)), 0)
  return Math.round((sum / graded.length) * 100)
}

export function topicStats(attempts: Attempt[]) {
  const map = new Map<string, { n: number; sum: number }>()
  for (const a of attempts) {
    const v = a.score ?? (a.correct === null ? undefined : a.correct ? 1 : 0)
    if (v === undefined) continue
    const e = map.get(a.topic) ?? { n: 0, sum: 0 }
    e.n++
    e.sum += v
    map.set(a.topic, e)
  }
  return [...map.entries()].map(([topic, e]) => ({ topic, n: e.n, pct: Math.round((e.sum / e.n) * 100) })).sort((a, b) => a.pct - b.pct)
}

/** Questions answered wrong most recently come back first (spaced review). */
export function weakQuestionIds(attempts: Attempt[]): string[] {
  const last = new Map<string, Attempt>()
  for (const a of [...attempts].sort((x, y) => x.at - y.at)) last.set(a.questionId, a)
  return [...last.values()].filter((a) => a.correct === false || (a.score !== undefined && a.score < 0.6)).map((a) => a.questionId)
}

export interface PlanDay {
  date: string
  items: { label: string; href: string }[]
}

/** Spread the remaining sections and questions over the days left. */
export function studyPlan(works: Work[], visits: Visit[], attempts: Attempt[], examDate: string | null, minutesPerDay: number, today = new Date()): PlanDay[] {
  const tasks: { label: string; href: string; minutes: number }[] = []
  for (const w of works) {
    const seen = new Set(visits.filter((v) => v.workId === w.id).map((v) => v.section))
    for (const s of SECTIONS) if (!seen.has(s)) tasks.push({ label: `${w.title}: ${SECTION_LABEL[s]}`, href: `/works/${w.id}?tab=${s}`, minutes: 15 })
    const done = new Set(attempts.filter((a) => a.workId === w.id).map((a) => a.questionId))
    const left = w.questions.filter((q) => !done.has(q.id)).length
    if (left) tasks.push({ label: `${w.title}: תרגול (${left} שאלות שלא נענו)`, href: `/practice?work=${w.id}`, minutes: 20 })
    tasks.push({ label: `${w.title}: סימולציית בגרות`, href: `/exam?work=${w.id}`, minutes: 45 })
  }
  const weak = weakQuestionIds(attempts).length
  const days: PlanDay[] = []
  const end = examDate ? new Date(examDate) : null
  const totalDays = end ? Math.max(1, Math.ceil((end.getTime() - today.getTime()) / 864e5)) : 14
  const perDay = Math.max(minutesPerDay, 10)
  let i = 0
  for (let d = 0; d < Math.min(totalDays, 60) && i < tasks.length; d++) {
    const date = new Date(today)
    date.setDate(date.getDate() + d)
    const items: { label: string; href: string }[] = []
    let used = 0
    if (weak && d % 2 === 0) {
      items.push({ label: `חזרה על ${weak} שאלות שטעית בהן`, href: '/practice?mode=weak' })
      used += 10
    }
    while (i < tasks.length && used + tasks[i].minutes <= perDay + 5) {
      items.push(tasks[i])
      used += tasks[i].minutes
      i++
    }
    if (!items.length && i < tasks.length) items.push(tasks[i++])
    days.push({ date: date.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'numeric' }), items })
  }
  return days
}
