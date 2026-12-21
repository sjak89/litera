import type { SourceDoc, Work } from './types'
import { lordOfTheFlies } from './works/lord-of-the-flies'

/** Built-in works. To add a work, add a folder under works/ and list it here,
 *  or create one from the app's admin screen (stored on the device). */
export const builtInWorks: Work[] = [lordOfTheFlies]

export function findSource(work: Work, id: string): SourceDoc | undefined {
  return work.sources.find((s) => s.id === id)
}
