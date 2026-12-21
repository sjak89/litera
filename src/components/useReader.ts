import { useEffect, useState } from 'react'
import { reader } from '../lib/tts'

export function useReader() {
  const [st, setSt] = useState({ speaking: false, paused: false, index: 0, total: 0, error: null as string | null, key: '' })
  useEffect(() => reader.subscribe(setSt), [])
  return st
}
