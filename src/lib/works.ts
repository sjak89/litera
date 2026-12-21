import { useLiveQuery } from 'dexie-react-hooks'
import { builtInWorks } from '../content/registry'
import type { Origin, SourceDoc, Work } from '../content/types'
import { db } from '../db/db'

/** All works: built-in content plus works the student created on the device. */
export async function loadWorks(): Promise<Work[]> {
  const custom = await db.customWorks.toArray()
  return [...builtInWorks, ...custom.map((c) => c.work)]
}

export function useWorks(): Work[] {
  return useLiveQuery(loadWorks, [], builtInWorks)
}

export function useWork(id: string | undefined): Work | undefined {
  const works = useWorks()
  return works.find((w) => w.id === id)
}

/** Source labels the student corrected ("this one is from my teacher"). */
export function useSourceOrigin(work: Work | undefined) {
  const overrides = useLiveQuery(() => db.sourceOverrides.toArray(), [], [])
  return (s: SourceDoc): Origin =>
    overrides.find((o) => o.key === `${work?.id}:${s.id}`)?.origin ?? s.origin
}

export async function setSourceOrigin(workId: string, sourceId: string, origin: Origin) {
  await db.sourceOverrides.put({ key: `${workId}:${sourceId}`, origin })
}
