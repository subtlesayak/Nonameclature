import { useEffect, useState } from 'react'
import type { Method, WordplayMode } from '../../../../packages/core/index.ts'
import { packCatalog } from '../../../../packages/lexical/catalog.ts'
import { listInstalledPacks } from '../lexicalPacks.ts'

export const methodPack: Partial<Record<Method, string>> = {
  dna: 'cmudict', roots: 'wold', wordplay: 'metaphors',
}

export const techniquePack: Partial<Record<WordplayMode, string>> = {
  double: 'oewn', embedded: 'oewn', phonetic: 'cmudict', rhyme: 'cmudict', metaphor: 'metaphors',
}

export function PackSuggestion({ id, openCorpora }: { id?: string; openCorpora: () => void }) {
  const [installed, setInstalled] = useState<Set<string>>()
  useEffect(() => {
    let current = true
    listInstalledPacks().then(packs => {
      if (current) setInstalled(new Set(packs.map(pack => pack.id)))
    }).catch(() => {})
    return () => { current = false }
  }, [])
  const pack = packCatalog.find(item => item.id === id)
  if (!pack || !installed || installed.has(pack.id)) return null
  return <button className="button quiet align-start" type="button" onClick={openCorpora}>
    Find {pack.title} in Corpora
  </button>
}
