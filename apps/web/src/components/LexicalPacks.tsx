import { useEffect, useState } from 'react'
import { Download, Library } from 'lucide-react'
import { packCatalog } from '../../../../packages/lexical/catalog.ts'
import { semanticPack } from '../../../../packages/lexical/semantic-catalog.ts'
import type { PackManifest, VocabularyScript } from '../../../../packages/lexical/types.ts'
import { installPack, listInstalledPacks, removePack } from '../lexicalPacks.ts'
import { useStudio } from '../store.ts'

const packUrl = (path: string) => new URL(path, document.baseURI)
const size = (bytes: number) => bytes < 1_000_000 ? Math.max(1, Math.round(bytes / 1000)) + ' KB' : (bytes / 1_000_000).toFixed(1) + ' MB'
const downloadablePacks = [...packCatalog, semanticPack]

export function LexicalPacks({ notify }: { notify: (message: string) => void }) {
  const [installed, setInstalled] = useState<PackManifest[]>([])
  const [pending, setPending] = useState('')
  const [error, setError] = useState('')
  const [ready, setReady] = useState(false)
  const vocabularyLanguage = useStudio(state => state.settings.vocabularyLanguage)
  const vocabularyScript = useStudio(state => state.settings.vocabularyScript)
  const setSettings = useStudio(state => state.setSettings)
  const semanticRanking = useStudio(state => state.semanticRanking)
  const setSemanticRanking = useStudio(state => state.setSemanticRanking)
  const languageOptions = new Map(installed.flatMap(pack => (pack.languages ?? []).map(language => [language.code, language] as const)))
  const selected = languageOptions.get(vocabularyLanguage)

  useEffect(() => {
    let current = true
    listInstalledPacks().then(packs => {
      if (current) { setInstalled(packs); setReady(true) }
    }).catch(() => {
      if (current) setError('Pack storage is unavailable in this browser.')
    })
    return () => { current = false }
  }, [])

  async function change(pack: PackManifest, remove: boolean) {
    setPending(pack.id)
    setError('')
    try {
      if (remove) await removePack(pack.id)
      else await installPack(pack, packUrl(pack.path))
      if (remove && pack.kind === 'embeddings') setSemanticRanking(false)
      const updated = await listInstalledPacks()
      if (remove) {
        const language = useStudio.getState().settings.vocabularyLanguage
        const removed = installed.find(item => item.id === pack.id)
        if (removed?.languages?.some(item => item.code === language)
          && !updated.some(item => item.languages?.some(option => option.code === language))) {
          setSettings({ vocabularyLanguage: 'en', vocabularyScript: 'latin' })
        }
      }
      setInstalled(updated)
      notify(remove ? `${pack.title} removed.` : `${pack.title} is available offline.`)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'The pack could not be saved. Try again.')
    } finally {
      setPending('')
    }
  }

  return <section className="panel large-panel lexical-packs" aria-labelledby="lexical-packs-title">
    <div className="section-top">
      <div><h2 id="lexical-packs-title">Lexical packs</h2><p>Download extra vocabulary, dictionary data, or the optional English ranking model. Installed packs work offline.</p></div>
    </div>
    {!!languageOptions.size && <fieldset className="field-grid lexical-preferences" aria-describedby="vocabulary-hint">
      <legend>Vocabulary preferences</legend>
      <label>Vocabulary language
        <select value={selected?.code ?? 'en'} onChange={event => setSettings({ vocabularyLanguage: event.target.value })}>
          {[...languageOptions.values()].map(language => <option value={language.code} key={language.code}>{language.label}</option>)}
        </select>
      </label>
      {selected?.alternateScript && <label>Vocabulary script
        <select value={vocabularyScript} onChange={event => setSettings({ vocabularyScript: event.target.value as VocabularyScript })}>
          <option value="latin">Latin spelling</option>
          <option value="native">Original script</option>
        </select>
      </label>}
      <p id="vocabulary-hint">Try Linguistic roots with English inspiration words such as “light, moon”. Lower the minimum length for short original-script names.</p>
    </fieldset>}
    <div className="dataset-list">
      {downloadablePacks.map(pack => {
        const local = installed.find(item => item.id === pack.id)
        const current = local?.version === pack.version && local?.sha256 === pack.sha256
        const shown = local ?? pack
        return <article className="lexical-pack" key={pack.id}>
          <div className="dataset-info"><Library size={19} aria-hidden="true" /><div>
            <h3>{pack.title}</h3><p>{pack.description}</p>
            <p>{local ? `Installed v${local.version}` : `v${pack.version} · ${size(pack.bytes)} download`} · {shown.entries.toLocaleString()} entries</p>
          </div></div>
          <div className="button-row">
            {!current && <button type="button" className="button secondary" disabled={!ready || !!pending} onClick={() => void change(pack, false)}>
              <Download size={16} aria-hidden="true" />
              {pending === pack.id ? 'Downloading…' : local ? 'Update pack' : 'Download pack'}
              <span className="sr-only"> {pack.title}</span>
            </button>}
            {local && <button type="button" className="button quiet" disabled={!!pending} onClick={() => void change(pack, true)}>
              Remove <span className="sr-only">{pack.title}</span>
            </button>}
          </div>
          {local && pack.kind === 'embeddings' && <label className="pack-checkbox">
            <input type="checkbox" checked={semanticRanking} onChange={event => setSemanticRanking(event.target.checked)} />
            Use local semantic ranking
          </label>}
          <div className="lexical-pack-links">
            <a href={shown.source.url} target="_blank" rel="noreferrer">Source · {shown.source.title}</a>
            {shown.licenses.map(license => <a key={license.path} href={packUrl(license.path).href} target="_blank" rel="noreferrer">{license.title}</a>)}
          </div>
        </article>
      })}
    </div>
    {error && <p role="alert" className="error">{error}</p>}
  </section>
}
