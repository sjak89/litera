import { beforeEach, describe, expect, it } from 'vitest'
import { fixVisualHebrew, looksReversed, normalize, reverseLine, stems } from '../lib/hebrew'
import { classify } from '../lib/classify'
import { builtInWorks } from '../content/registry'
import { concepts } from '../content/concepts'
import { db } from '../db/db'
import { addFile, deleteFile, findDuplicate } from '../lib/pipeline'
import { accuracy, streak } from '../lib/stats'
import { search } from '../lib/search'
import { exportBackup, importBackup } from '../lib/backup'

describe('hebrew', () => {
  it('detects and fixes reversed lines', () => {
    const logical = 'ראלף מוצא את הקונכייה על החוף'
    const visual = [...logical].reverse().join('')
    expect(looksReversed(visual)).toBe(true)
    expect(looksReversed(logical)).toBe(false)
    expect(reverseLine(visual)).toBe(logical)
    expect(fixVisualHebrew(visual + '\n' + logical)).toBe(logical + '\n' + logical)
  })
  it('normalizes finals and niqqud', () => {
    expect(normalize('שָׁלוֹם!')).toBe('שלומ')
    expect(stems('בקונכייה')).toContain('קונכייה')
  })
})

describe('classify', () => {
  it('links Lord of the Flies material', () => {
    const c = classify('סיכום בעל זבוב.pdf', 'ראלף, ג׳ק ופיגי על האי. הקונכייה מסמלת דמוקרטיה.', builtInWorks, concepts, 'pdf')
    expect(c.works[0]?.id).toBe('lord-of-the-flies')
    expect(c.kindGuess).toBe('summary')
  })
  it('flags unknown material for review', () => {
    const c = classify('scan.jpg', '', builtInWorks, concepts, 'jpg')
    expect(c.works.length).toBe(0)
    expect(c.reviewReasons.length).toBeGreaterThan(0)
  })
})

describe('stats', () => {
  it('computes accuracy and streak', () => {
    const now = Date.now()
    const a = [{ id: '1', questionId: 'q', workId: 'w', correct: true, at: now }, { id: '2', questionId: 'q2', workId: 'w', correct: false, at: now - 864e5 }] as never[]
    expect(accuracy(a)).toBe(50)
    expect(streak(a, [], now)).toBe(2)
  })
})

describe('materials pipeline', () => {
  beforeEach(async () => { await Promise.all(db.tables.map((t) => t.clear())) })
  it('stores, versions and safely deletes files', async () => {
    const f = new File(['שלום'], 'a.txt', { type: 'text/plain' })
    const id1 = await addFile(f)
    expect(await db.blobs.get(id1)).toBeTruthy()
    expect((await findDuplicate(new File(['שלום'], 'b.txt')))?.id).toBe(id1)
    const id2 = await addFile(new File(['שלום 2'], 'a.txt'), { replaces: id1 })
    const v2 = await db.files.get(id2)
    expect(v2?.version).toBe(2)
    expect((await db.files.get(id1))?.latest).toBe(false)
    await deleteFile(id2)
    expect((await db.files.get(id1))?.latest).toBe(true)
    expect(await db.files.count()).toBe(1)
  })
  it('searches built-in content', async () => {
    const hits = await search('קונכייה', builtInWorks)
    expect(hits.length).toBeGreaterThan(0)
  })
  it('round-trips a backup without the AI key', async () => {
    await addFile(new File(['טקסט'], 'x.txt'))
    await db.settings.put({ key: 'ai', value: { provider: 'anthropic', apiKey: 'secret', model: 'm', baseUrl: '' } })
    // jsdom + fake-indexeddb cannot store real Blobs; file bytes are covered in the browser check
    await db.blobs.clear()
    const blob = await exportBackup()
    expect(await blob.text()).not.toContain('secret')
    await Promise.all(db.tables.map((t) => t.clear()))
    const r = await importBackup(blob, 'merge')
    expect(r.added).toBeGreaterThan(0)
    expect(await db.files.count()).toBe(1)
  })
})

import { gradeOnDevice } from '../lib/grade'
describe('gradeOnDevice', () => {
  const base = { prompt: 'מה מסמלת הקונכייה?', keyPoints: ['הקונכייה מסמלת סדר ודמוקרטיה', 'שבירת הקונכייה מסמנת קריסת הציוויליזציה'], concepts: [] }
  it('scores a relevant answer above an empty one', () => {
    const good = gradeOnDevice({ ...base, answer: 'ראשית, הקונכייה מסמלת סדר ודמוקרטיה: מי שמחזיק בה רשאי לדבר. בנוסף, כאשר הקונכייה נשברת ופיגי נהרג, זה מסמן את קריסת הציוויליזציה. לכן היא סמל מרכזי.' })
    const bad = gradeOnDevice({ ...base, answer: 'לא יודע' })
    expect(good.score).toBeGreaterThan(bad.score)
    expect(good.score).toBeGreaterThan(40)
    expect(bad.missing.length).toBeGreaterThan(0)
  })
  it('handles oral answers with fluency stats', () => {
    const r = gradeOnDevice({ ...base, answer: 'אממ כאילו הקונכייה מסמלת סדר ודמוקרטיה', oral: { seconds: 20 } })
    expect(r.score).toBeGreaterThanOrEqual(0)
    expect(r.score).toBeLessThanOrEqual(100)
  })
})

import { vi } from 'vitest'
import { gradeWithAI } from '../lib/grade'
describe('gradeWithAI with Gemini', () => {
  it('sends the recording and reads transcript + delivery', async () => {
    const calls: { url: string; body: { contents: { parts: { text?: string; inline_data?: { mime_type: string } }[] }[] } }[] = []
    vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
      calls.push({ url, body: JSON.parse(init.body as string) })
      const out = { score: 78, criteria: [{ name: 'תוכן', score: 30, max: 40, note: 'טוב' }], covered: [true, false], strengths: ['ברור'], improve: ['הוסף את שבירת הקונכייה'], summary: 'טוב', transcript: 'הקונכייה מסמלת סדר', delivery: ['קצב טוב'] }
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(out) }] } }] }), { status: 200 })
    }))
    const r = await gradeWithAI({ provider: 'gemini', apiKey: 'k', model: 'gemini-x-flash', baseUrl: '' }, {
      prompt: 'מה מסמלת הקונכייה?', keyPoints: ['סדר', 'קריסה'], concepts: [], answer: 'תמלול שגוי', oral: { seconds: 30 }, audio: new Blob([new Uint8Array([1, 2, 3])], { type: 'audio/mp4' }),
    })
    vi.unstubAllGlobals()
    expect(calls[0].url).toContain('gemini-x-flash:generateContent')
    expect(calls[0].body.contents[0].parts[1].inline_data?.mime_type).toBe('audio/mp4')
    expect(r.score).toBe(78)
    expect(r.heard).toBe(true)
    expect(r.transcript).toBe('הקונכייה מסמלת סדר')
    expect(r.missing).toEqual(['קריסה'])
  })
})
