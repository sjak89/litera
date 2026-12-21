import Dexie, { type Table } from 'dexie'
import type { DocKind, Origin, Work } from '../content/types'

// Everything the student creates is stored on the device in IndexedDB.
// Original files are kept as Blobs, separately from the text we extract from
// them, so deleting extracted text never deletes the original.

export type FileStatus = 'queued' | 'processing' | 'done' | 'review' | 'error'

export interface StoredFile {
  id: string
  name: string
  size: number
  mime: string
  ext: string
  /** SHA-256 of the bytes, for duplicate detection */
  hash: string
  folderId: string | null
  workIds: string[]
  kind: DocKind
  origin: Origin
  description: string
  notes: string
  tags: string[]
  status: FileStatus
  error?: string
  /** why the pipeline wants the student to confirm the classification */
  reviewReasons?: string[]
  /** groups every version of the same document */
  versionGroup: string
  version: number
  /** true for the newest version in its group */
  latest: boolean
  createdAt: number
  updatedAt: number
}

export interface FileBlob {
  fileId: string
  blob: Blob
}

export interface ExtractedText {
  fileId: string
  /** one entry per page / slide / sheet */
  pages: string[]
  method: 'text' | 'ocr' | 'mixed' | 'none'
  language: 'he' | 'en' | 'mixed' | 'unknown'
  detected: {
    works: { id: string; score: number }[]
    concepts: string[]
    themes: string[]
    hasQuestions: boolean
    kindGuess: DocKind
  }
}

export interface Folder {
  id: string
  name: string
  parentId: string | null
  createdAt: number
}

export interface ProcessingLog {
  id?: number
  fileId: string
  at: number
  level: 'info' | 'warn' | 'error'
  message: string
}

export interface Attempt {
  id?: number
  questionId: string
  workId: string
  topic: string
  type: string
  correct: boolean | null
  /** for open answers: share of key points the student ticked */
  score?: number
  answer: string
  at: number
}

export interface ExamResult {
  id?: number
  workId: string
  title: string
  at: number
  durationSec: number
  questionIds: string[]
  answers: Record<string, string>
  selfScores: Record<string, number>
  autoScore: number
  maxScore: number
}

export interface Visit {
  key: string // `${workId}:${section}`
  workId: string
  section: string
  at: number
}

export interface Note {
  id: string
  workId: string
  text: string
  createdAt: number
  updatedAt: number
}

export interface Setting {
  key: string
  value: unknown
}

export interface SourceOverride {
  key: string // `${workId}:${sourceId}`
  origin: Origin
}

export interface CustomWork {
  id: string
  work: Work
  createdAt: number
}

export class LiteraDB extends Dexie {
  files!: Table<StoredFile, string>
  blobs!: Table<FileBlob, string>
  texts!: Table<ExtractedText, string>
  folders!: Table<Folder, string>
  logs!: Table<ProcessingLog, number>
  attempts!: Table<Attempt, number>
  exams!: Table<ExamResult, number>
  visits!: Table<Visit, string>
  notes!: Table<Note, string>
  settings!: Table<Setting, string>
  sourceOverrides!: Table<SourceOverride, string>
  customWorks!: Table<CustomWork, string>

  constructor(name = 'litera') {
    super(name)
    this.version(1).stores({
      files: 'id, hash, folderId, *workIds, kind, status, versionGroup, createdAt',
      blobs: 'fileId',
      texts: 'fileId',
      folders: 'id, parentId',
      logs: '++id, fileId, at',
      attempts: '++id, questionId, workId, topic, at',
      exams: '++id, workId, at',
      visits: 'key, workId, at',
      notes: 'id, workId, updatedAt',
      settings: 'key',
      sourceOverrides: 'key',
      customWorks: 'id',
    })
    // v2: index attempts by type (oral answers have their own history)
    this.version(2).stores({ attempts: '++id, questionId, workId, topic, type, at' })
  }
}

export const db = new LiteraDB()

export const uid = () =>
  (crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`)

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const row = await db.settings.get(key)
  return (row?.value as T) ?? fallback
}

export async function setSetting(key: string, value: unknown) {
  await db.settings.put({ key, value })
}

/** Ask the browser not to evict our data (important on iPhone). */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (navigator.storage?.persisted && (await navigator.storage.persisted())) return true
    return (await navigator.storage?.persist?.()) ?? false
  } catch {
    return false
  }
}
