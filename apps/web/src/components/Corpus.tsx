import { useState } from 'react'
import { BookOpen, ChevronDown, FileUp, X } from 'lucide-react'
import { importCorpus, presetCategories, studioDatasets, themedPresets, type PresetCategory } from '../../../../packages/datasets/index.ts'
import { useStudio } from '../store.ts'
import { LexicalPacks } from './LexicalPacks.tsx'

const presetGroups = Object.entries(presetCategories) as [PresetCategory, string][]
const searchText = (value: string) => value.toLowerCase().normalize('NFD').replace(/(?<=\p{Script=Latin})\p{M}+/gu, '')

export function Corpus({ notify }: { notify: (message: string) => void }) {
  const { custom, corpusDraft, setCorpusDraft, weights, setCustom, setCorpusWeight, setCorpusEnabled, disableCorpora, resetWeights, settings } = useStudio()
  const draft = corpusDraft ?? custom?.words.join('\n') ?? ''
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<PresetCategory | 'all' | 'included'>('all')
  const source = [
    ...[...studioDatasets, ...(custom ? [custom] : [])].map(dataset => ({ category: 'studio' as const, dataset })),
    ...themedPresets,
  ]
  const total = source.reduce((sum, { dataset }) => sum + (weights[dataset.id] ?? 0), 0)
  const included = source.filter(({ dataset }) => (weights[dataset.id] ?? 0) > 0).length
  const normalizedQuery = searchText(query.trim())
  const keywords = normalizedQuery.split(/\s+/u)
  const filtered = filter !== 'all' || !!normalizedQuery
  const matches = source.filter(({ category, dataset }) => {
    if (filter === 'included' && !(weights[dataset.id] > 0)) return false
    if (filter !== 'all' && filter !== 'included' && filter !== category) return false
    if (!normalizedQuery) return true
    const labels = searchText(dataset.name + ' ' + presetCategories[category])
    return keywords.every(term => labels.includes(term))
      || dataset.words.some(word => searchText(word.replaceAll('_', ' ')) === normalizedQuery)
  })
  const weighted = settings.mix === 'weighted'

  function save(text: string, name: string) {
    try {
      const dataset = importCorpus(text, name)
      setCustom(dataset)
      setError('')
      notify(`Imported ${dataset.words.length} words.`)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Unable to read the corpus. Try a plain text file.')
    }
  }

  return <div className="corpora-view">
    <div className="corpus-layout">
      <section className="panel large-panel" aria-labelledby="mixer-title">
        <div className="section-top"><div><h2 id="mixer-title">Name data presets</h2><p>{weighted
          ? 'Weights mix lists wherever their spelling patterns overlap. The percentages show relative weights.'
          : 'Include lists to train Markov. Choose Weighted in Advanced controls to adjust their relative weights.'}</p></div>
          <div className="button-row">
            <button className="button secondary" type="button" disabled={!total} onClick={disableCorpora}>Disable all</button>
            <button className="button secondary" type="button" onClick={resetWeights}>Reset weights</button>
          </div>
        </div>
        <div className="preset-filters">
          <label>Search presets<input type="search" value={query} maxLength={80} placeholder="Birds, rivers, Tokyo…" onChange={event => setQuery(event.target.value)} /></label>
          <label>Preset category<select value={filter} onChange={event => setFilter(event.target.value as typeof filter)}>
            <option value="all">All categories</option>
            <option value="included">Included only</option>
            {presetGroups.map(([id, label]) => <option value={id} key={id}>{label}</option>)}
          </select></label>
        </div>
        <p className="preset-summary" role="status">{filtered ? `${matches.length} matching lists · ${included} included in the mix`
          : `${source.length} training lists · ${included} included`}</p>
        <div className="preset-groups">
          {!matches.length && <p className="preset-empty">Try a different preset name, topic, or training word.</p>}
          {presetGroups.map(([category, label]) => {
            const rows = matches.filter(item => item.category === category)
            if (!rows.length) return null
            return <details key={category + ':' + (normalizedQuery || filter)} className="preset-group" open={filtered || category === 'studio'}>
              <summary><span>{label}</span><span className="preset-count">{rows.length}</span><ChevronDown size={16} aria-hidden="true" /></summary>
              <div className="dataset-list">
                {rows.map(({ dataset }) => <div className="dataset" key={dataset.id}>
                  <div className="dataset-info"><BookOpen size={19} aria-hidden="true" /><div>
                    <h3>{dataset.name}</h3><p>{dataset.words.length} words · {dataset.license}</p>
                  </div></div>
                  <div className="dataset-control">
                    <label className="check dataset-enabled">
                      <input type="checkbox" aria-label={'Include ' + dataset.name} checked={(weights[dataset.id] ?? 0) > 0}
                        onChange={event => setCorpusEnabled(dataset.id, event.target.checked)} /> Include
                    </label>
                    {weighted && <>
                      <input type="range" aria-label={dataset.name + ' weight'} min={0} max={100} value={weights[dataset.id] ?? 0}
                        disabled={!(weights[dataset.id] > 0)}
                        onChange={event => setCorpusWeight(dataset.id, event.target.valueAsNumber)} />
                      <output aria-label={dataset.name + ' relative weight'}>{total ? Math.round(100 * (weights[dataset.id] ?? 0) / total) : 0}%</output>
                    </>}
                  </div>
                  <div className="dataset-source">
                    {dataset.sourceUrl ? <a href={dataset.sourceUrl} target="_blank" rel="noreferrer">{dataset.source}</a> : dataset.source} · {dataset.language}
                  </div>
                </div>)}
              </div>
            </details>
          })}
        </div>
      </section>
      <section className="panel large-panel" aria-labelledby="custom-title">
        <div className="section-top"><div><h2 id="custom-title">Custom corpus</h2><p>Paste words or import a text or CSV file. Use underscores to separate name parts, as in Mira_Voss. Your corpus stays on this device.</p></div></div>
        <form className="stack" onSubmit={event => { event.preventDefault(); save(draft, 'Pasted words') }}>
          <label>Training words<textarea rows={9} value={draft} maxLength={750000} placeholder="lumen, iris, vista…" onChange={event => setCorpusDraft(event.target.value)} /></label>
          <div className="button-row">
            <button className="button primary" type="submit">Use these words</button>
            <label className="button secondary file-button"><FileUp size={16} aria-hidden="true" /> Import file
              <input type="file" accept=".txt,.csv,text/plain,text/csv" onChange={async event => {
                const file = event.target.files?.[0]
                event.target.value = ''
                if (!file) return
                if (file.size > 750000) { setError('Choose a text file smaller than 750 KB.'); return }
                try { save(await file.text(), file.name) } catch { setError('Unable to read this file. Try a plain text file.') }
              }} />
            </label>
          </div>
          {error && <p className="error" role="alert">{error}</p>}
          {custom && <button type="button" className="button quiet align-start" onClick={() => {
            setCustom(undefined); notify('Removed the corpus from the mixer. The words are still in the editor.')
          }}><X size={16} /> Remove from mixer</button>}
        </form>
      </section>
    </div>
    <LexicalPacks notify={notify} />
  </div>
}
