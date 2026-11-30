import { useEffect, useState } from 'react'
import type { Settings } from '../../../../packages/core/index.ts'
import { starterMeaningLanguages } from '../../../../packages/lexical/meaning-starter.ts'
import { listInstalledPacks } from '../lexicalPacks.ts'

export function MeaningDiscovery({ settings, update, openCorpora, surprise, disabled }: {
  settings: Settings; update: (settings: Partial<Settings>) => void; openCorpora: () => void
  surprise: () => void; disabled: boolean
}) {
  const [languages, setLanguages] = useState(starterMeaningLanguages)
  useEffect(() => {
    let mounted = true
    listInstalledPacks().then(packs => {
      if (mounted) setLanguages(new Map([...starterMeaningLanguages,
        ...packs.flatMap(pack => pack.languages?.map(({ code, label }) => [code, label] as const) ?? [])]))
    }).catch(() => { /* The built-in glossary is still available. */ })
    return () => { mounted = false }
  }, [])
  const missing = settings.meaningLanguage !== 'any' && !languages.has(settings.meaningLanguage)

  return <fieldset className="field-grid lexical-preferences">
    <legend>Explore recorded meanings</legend>
    <label>Language
      <select value={settings.meaningLanguage} onChange={event => update({ meaningLanguage: event.target.value })}>
        <option value="any">Any available language</option>
        {[...languages].map(([code, label]) => <option value={code} key={code}>{label}</option>)}
        {missing && <option value={settings.meaningLanguage}>{settings.meaningLanguage} (pack needed)</option>}
      </select>
    </label>
    <label>Spelling
      <select value={settings.vocabularyScript} onChange={event => update({ vocabularyScript: event.target.value as Settings['vocabularyScript'] })}>
        <option value="latin">Latin spelling</option>
        <option value="native">Original script when available</option>
      </select>
    </label>
    <p>{missing ? 'Install the pack for this language or choose another language.'
      : 'Enter a theme or spelling to bring matches to the top, or choose a surprise batch.'}</p>
    <div className="button-row">
      <button type="button" className="button secondary" onClick={surprise} disabled={disabled || missing}>Surprise me</button>
      <button type="button" className="button quiet" onClick={openCorpora}>Explore lexical packs</button>
    </div>
  </fieldset>
}
