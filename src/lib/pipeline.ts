// Upload + processing pipeline. Each step is logged, and failures are kept
// visible with a retry button. Nothing is overwritten without permission.
import { concepts } from '../content/concepts'
import { db, uid, type StoredFile } from '../db/db'
import { classify } from './classify'
import { extOf, extractText, sha256 } from './extract'
import { detectLanguage } from './hebrew'
import { loadWorks } from './works'

export interface UploadOptions {
  folderId?: string | null
  workIds?: string[]
  /** id of an existing file this upload is a new version of */
  replaces?: string
}

export async function log(fileId: string, level: 'info' | 'warn' | 'error', message: string) {
  await db.logs.add({ fileId, at: Date.now(), level, message })
}

export async function findDuplicate(file: File): Promise<StoredFile | undefined> {
  const hash = await sha256(file)
  return db.files.where('hash').equals(hash).first()
}

/** Store the original file, then queue it for processing. */
export async function addFile(file: File, opts: UploadOptions = {}): Promise<string> {
  const id = uid()
  const hash = await sha256(file)
  const now = Date.now()
  let versionGroup: string = id
  let version = 1
  if (opts.replaces) {
    const prev = await db.files.get(opts.replaces)
    if (prev) {
      versionGroup = prev.versionGroup
      const siblings = await db.files.where('versionGroup').equals(prev.versionGroup).toArray()
      version = Math.max(...siblings.map((s) => s.version)) + 1
      await db.files.where('versionGroup').equals(prev.versionGroup).modify({ latest: false })
    }
  }
  const prev = opts.replaces ? await db.files.get(opts.replaces) : undefined
  const rec: StoredFile = {
    id, name: file.name, size: file.size, mime: file.type, ext: extOf(file.name), hash,
    folderId: opts.folderId ?? prev?.folderId ?? null,
    workIds: opts.workIds ?? prev?.workIds ?? [],
    kind: prev?.kind ?? 'other', origin: prev?.origin ?? 'personal',
    description: prev?.description ?? '', notes: prev?.notes ?? '', tags: prev?.tags ?? [],
    status: 'queued', versionGroup, version, latest: true, createdAt: now, updatedAt: now,
  }
  await db.transaction('rw', db.files, db.blobs, async () => {
    await db.files.add(rec)
    await db.blobs.add({ fileId: id, blob: file })
  })
  await log(id, 'info', `הקובץ נשמר (${(file.size / 1024).toFixed(0)}KB)${version > 1 ? `, גרסה ${version}` : ''}`)
  return id
}

let running = false
const listeners = new Set<(fileId: string, msg: string) => void>()
export const onProgress = (fn: (fileId: string, msg: string) => void) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

/** Process queued files one at a time (OCR is heavy on phones). */
export async function runQueue() {
  if (running) return
  running = true
  try {
    for (;;) {
      const next = await db.files.where('status').equals('queued').first()
      if (!next) break
      await processFile(next.id)
    }
  } finally {
    running = false
  }
}

export async function processFile(id: string) {
  const file = await db.files.get(id)
  const blob = await db.blobs.get(id)
  if (!file || !blob) return
  await db.files.update(id, { status: 'processing', error: undefined, updatedAt: Date.now() })
  const say = (m: string) => listeners.forEach((l) => l(id, m))
  try {
    await log(id, 'info', `זוהה פורמט: ${file.ext || 'לא ידוע'}`)
    const { pages, method } = await extractText(blob.blob, file.ext, say)
    const text = pages.join('\n\n')
    await log(id, 'info', `חולץ טקסט (${method === 'ocr' ? 'OCR' : method === 'mixed' ? 'טקסט + OCR' : 'שכבת טקסט'}), ${text.length} תווים`)
    const works = await loadWorks()
    const c = classify(file.name, text, works, concepts, file.ext)
    await db.texts.put({
      fileId: id, pages, method: text.trim() ? method : 'none', language: detectLanguage(text),
      detected: { works: c.works, concepts: c.concepts, themes: c.themes, hasQuestions: c.hasQuestions, kindGuess: c.kindGuess },
    })
    const patch: Partial<StoredFile> = {
      status: c.reviewReasons.length ? 'review' : 'done',
      reviewReasons: c.reviewReasons,
      updatedAt: Date.now(),
    }
    // Only fill fields the student hasn't set themselves.
    if (!file.workIds.length && c.works[0] && c.works[0].score >= 8) patch.workIds = [c.works[0].id]
    if (file.kind === 'other') patch.kind = c.kindGuess
    await db.files.update(id, patch)
    await log(id, c.reviewReasons.length ? 'warn' : 'info', c.reviewReasons.length ? `דרוש אישור: ${c.reviewReasons.join(', ')}` : 'העיבוד הושלם')
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    await db.files.update(id, { status: 'error', error: msg, updatedAt: Date.now() })
    await log(id, 'error', msg)
  }
}

export async function retry(id: string) {
  await db.files.update(id, { status: 'queued', error: undefined })
  void runQueue()
}

/** Confirm the classification after review. */
export async function confirmFile(id: string, patch: Partial<StoredFile>) {
  await db.files.update(id, { ...patch, status: 'done', reviewReasons: [], updatedAt: Date.now() })
  await log(id, 'info', 'הסיווג אושר ידנית')
}

/** Delete a file. Removes the original, its text and its log. */
export async function deleteFile(id: string) {
  const f = await db.files.get(id)
  await db.transaction('rw', [db.files, db.blobs, db.texts, db.logs], async () => {
    await db.files.delete(id)
    await db.blobs.delete(id)
    await db.texts.delete(id)
    await db.logs.where('fileId').equals(id).delete()
  })
  // If we removed the newest version, promote the previous one.
  if (f?.latest) {
    const rest = await db.files.where('versionGroup').equals(f.versionGroup).sortBy('version')
    const top = rest[rest.length - 1]
    if (top) await db.files.update(top.id, { latest: true })
  }
}
