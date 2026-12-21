// Offline search across the built-in library and the student's uploaded files.
import { concepts } from '../content/concepts'
import type { Block, Origin, Work } from '../content/types'
import { db } from '../db/db'
import { normalize, stems } from './hebrew'

export interface Hit {
  id: string
  kind: 'content' | 'upload' | 'concept'
  title: string
  snippet: string
  /** where to go in the app */
  href: string
  /** e.g. "עמוד 3" */
  location?: string
  origin: Origin | 'derived'
  sources: string[]
  workId?: string
  score: number
}

function terms(q: string): string[][] {
  return normalize(q)
    .split(' ')
    .filter((t) => t.length > 1 && !STOP.has(t))
    .map(stems)
}

const STOP = new Set(['של', 'את', 'על', 'עם', 'זה', 'מה', 'מי', 'איך', 'למה', 'כל', 'לי', 'יש', 'הוא', 'היא', 'אני', 'תסביר', 'תסכם', 'תמצא', 'הסבר'])

export function scoreText(text: string, q: string[][]): number {
  const n = normalize(text)
  let s = 0
  for (const variants of q) {
    const found = variants.some((v) => n.includes(v))
    if (found) s += 1 + Math.min(variants.reduce((a, v) => a + (n.split(v).length - 1), 0), 5) * 0.2
  }
  return s
}

function snippet(text: string, q: string[][], len = 220): string {
  const n = text
  const lower = normalize(text)
  let pos = -1
  for (const variants of q) for (const v of variants) {
    const i = lower.indexOf(v)
    if (i >= 0 && (pos < 0 || i < pos)) pos = i
  }
  if (pos < 0) return n.slice(0, len) + (n.length > len ? '…' : '')
  const start = Math.max(0, pos - 60)
  return (start ? '…' : '') + n.slice(start, start + len) + (start + len < n.length ? '…' : '')
}

/** Flatten a work into searchable passages. */
export function workPassages(w: Work): { id: string; title: string; text: string; href: string; sources: string[] }[] {
  const base = `/works/${w.id}`
  const out: { id: string; title: string; text: string; href: string; sources: string[] }[] = []
  const blocks = (label: string, tab: string, bs: Block[]) =>
    bs.forEach((b, i) => out.push({ id: `${w.id}:${tab}:${label}:${i}`, title: `${w.title} · ${label}`, text: b.text, href: `${base}?tab=${tab}`, sources: b.sources }))
  blocks('סיכום קצר', 'overview', w.explanations.short)
  blocks('הסבר מפורט', 'overview', w.explanations.detailed)
  blocks('ניתוח מעמיק', 'overview', w.explanations.deep)
  blocks('רקע', 'overview', [...(w.authorBio ?? []), ...(w.context ?? [])])
  blocks('הסיום', 'themes', w.ending ?? [])
  w.chapters.forEach((c) => out.push({ id: `${w.id}:ch:${c.n}`, title: `${w.title} · פרק ${c.n}: ${c.title}`, text: c.summary, href: `${base}?tab=plot`, sources: c.sources }))
  w.characters.forEach((c) => c.description.forEach((d, i) => out.push({ id: `${w.id}:char:${c.id}:${i}`, title: `${w.title} · ${c.name}`, text: `${c.name} (${c.represents}). ${d.text}`, href: `${base}?tab=characters`, sources: d.sources })))
  w.motifs.forEach((m) => m.meaning.forEach((d, i) => out.push({ id: `${w.id}:motif:${m.id}:${i}`, title: `${w.title} · ${m.name}`, text: `${m.name}: ${d.text}`, href: `${base}?tab=symbols`, sources: d.sources })))
  w.themes.forEach((t) => t.body.forEach((d, i) => out.push({ id: `${w.id}:theme:${t.id}:${i}`, title: `${w.title} · ${t.name}`, text: d.text, href: `${base}?tab=themes`, sources: d.sources })))
  w.interpretations.forEach((t) => t.body.forEach((d, i) => out.push({ id: `${w.id}:int:${t.id}:${i}`, title: `${w.title} · ${t.name}`, text: d.text, href: `${base}?tab=themes`, sources: d.sources })))
  w.quotes.forEach((q, i) => out.push({ id: `${w.id}:q:${i}`, title: `${w.title} · ציטוט (${q.speaker})`, text: `"${q.text}" ${q.context}`, href: `${base}?tab=quotes`, sources: q.sources }))
  return out
}

export async function search(query: string, works: Work[], opts: { workId?: string; limit?: number } = {}): Promise<Hit[]> {
  const q = terms(query)
  if (!q.length) return []
  const hits: Hit[] = []
  for (const w of works) {
    if (opts.workId && w.id !== opts.workId) continue
    for (const p of workPassages(w)) {
      const s = scoreText(p.title + ' ' + p.text, q)
      if (s > 0) hits.push({ id: p.id, kind: 'content', title: p.title, snippet: snippet(p.text, q), href: p.href, origin: 'derived', sources: p.sources, workId: w.id, score: s })
    }
  }
  for (const c of concepts) {
    if (opts.workId && !c.workIds.includes(opts.workId)) continue
    const s = scoreText(`${c.term} ${c.short} ${c.detailed}`, q) * 1.2
    if (s > 0) hits.push({ id: 'concept:' + c.id, kind: 'concept', title: `מושג: ${c.term}`, snippet: c.short, href: `/concepts#${c.id}`, origin: 'derived', sources: c.sources, score: s })
  }
  const files = await db.files.filter((f) => f.latest).toArray()
  const texts = await db.texts.bulkGet(files.map((f) => f.id))
  files.forEach((f, i) => {
    const t = texts[i]
    if (opts.workId && !f.workIds.includes(opts.workId)) return
    const nameScore = scoreText(f.name + ' ' + f.description + ' ' + f.notes, q) * 1.5
    t?.pages.forEach((page, pi) => {
      const s = scoreText(page, q) + nameScore
      if (s > 0) hits.push({ id: `file:${f.id}:${pi}`, kind: 'upload', title: f.name, snippet: snippet(page, q), href: `/materials/${f.id}?page=${pi + 1}`, location: t.pages.length > 1 ? `עמוד ${pi + 1}` : undefined, origin: f.origin, sources: [], workId: f.workIds[0], score: s })
    })
    if (!t?.pages.length && nameScore > 0) hits.push({ id: `file:${f.id}`, kind: 'upload', title: f.name, snippet: f.description || 'אין טקסט מחולץ', href: `/materials/${f.id}`, origin: f.origin, sources: [], score: nameScore })
  })
  return hits.sort((a, b) => b.score - a.score).slice(0, opts.limit ?? 30)
}
