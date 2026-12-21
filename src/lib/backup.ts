// Full backup of everything on the device into one .zip file, and restore.
// Use it to move data between the iPhone and the computer, or to keep a
// safe copy. Restore never deletes: it only adds what's missing, unless
// "replace" is chosen explicitly.
import JSZip from 'jszip'
import { db, setSetting } from '../db/db'

const TABLES = ['files', 'texts', 'folders', 'logs', 'attempts', 'exams', 'visits', 'notes', 'settings', 'sourceOverrides', 'customWorks'] as const

export async function exportBackup(): Promise<Blob> {
  const zip = new JSZip()
  const data: Record<string, unknown[]> = {}
  for (const t of TABLES) {
    let rows = await db.table(t).toArray()
    // never put the AI key in a backup file
    if (t === 'settings') rows = rows.map((r) => (r.key === 'ai' ? { ...r, value: { ...r.value, apiKey: '' } } : r))
    data[t] = rows
  }
  zip.file('data.json', JSON.stringify({ app: 'litera', version: 1, exportedAt: new Date().toISOString(), data }))
  const blobs = await db.blobs.toArray()
  for (const b of blobs) zip.file(`files/${b.fileId}`, b.blob)
  const out = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' })
  await setSetting('lastBackupAt', Date.now())
  return out
}

export async function importBackup(file: Blob, mode: 'merge' | 'replace'): Promise<{ added: number; skipped: number }> {
  const zip = await JSZip.loadAsync(file)
  const json = zip.file('data.json')
  if (!json) throw new Error('הקובץ הזה אינו גיבוי של LITERA')
  const parsed = JSON.parse(await json.async('string'))
  if (parsed.app !== 'litera') throw new Error('הקובץ הזה אינו גיבוי של LITERA')
  let added = 0
  let skipped = 0
  await db.transaction('rw', [...TABLES.map((t) => db.table(t)), db.blobs], async () => {
    if (mode === 'replace') {
      for (const t of TABLES) await db.table(t).clear()
      await db.blobs.clear()
    }
    for (const t of TABLES) {
      const table = db.table(t)
      const pk = table.schema.primKey.keyPath as string
      for (const row of parsed.data[t] ?? []) {
        if (t === 'settings' && row.key === 'ai') continue
        const key = row[pk]
        if (key !== undefined && (await table.get(key))) {
          skipped++
          continue
        }
        if (pk === 'id' && table.schema.primKey.auto) delete row.id
        await table.add(row)
        added++
      }
    }
  })
  for (const name of Object.keys(zip.files).filter((n) => n.startsWith('files/') && !zip.files[n].dir)) {
    const fileId = name.slice(6)
    if (await db.blobs.get(fileId)) continue
    const meta = await db.files.get(fileId)
    const blob = await zip.file(name)!.async('blob')
    await db.blobs.put({ fileId, blob: meta ? new Blob([blob], { type: meta.mime }) : blob })
  }
  return { added, skipped }
}
