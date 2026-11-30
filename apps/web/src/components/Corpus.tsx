import { useState } from 'react'
import { BookOpen, FileUp, X } from 'lucide-react'
import { datasets, importCorpus, modeWeights } from '../../../../packages/datasets/index.ts'
import { useStudio } from '../store.ts'
import { LexicalPacks } from './LexicalPacks.tsx'

export function Corpus({ notify }: { notify: (message: string) => void }) {
  const { custom, weights, setCustom, setWeights, setCorpusEnabled, settings } = useStudio()
  const [draft, setDraft] = useState(custom?.words.join('\n') ?? '')
  const [error, setError] = useState('')
  const source = [...datasets, ...(custom ? [custom] : [])]
  const total = source.reduce((sum, dataset) => sum + (weights[dataset.id] ?? 0), 0)
  const weighted = settings.mix === 'weighted'

  function save(text: string, name: string) {
    try {
      const dataset = importCorpus(text, name)
      setCustom(dataset)
      setDraft(dataset.words.join('\n'))
      setError('')
      notify(`Imported ${dataset.words.length} words.`)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Unable to read the corpus. Try a plain text file.')
    }
  }

  return <div className="corpora-view">
    <div className="corpus-layout">
    <section className="panel large-panel" aria-labelledby="mixer-title">
      <div className="section-top"><div><h2 id="mixer-title">Dataset mixer</h2><p>{weighted
        ? 'Choose which corpora to include and set how much each influences Markov generation.'
        : 'Choose which corpora to include. Switch to Weighted in Advanced controls to set their influence.'}</p></div>
        <div className="button-row">
          <button className="button secondary" type="button" disabled={!total}
            onClick={() => setWeights(Object.fromEntries(source.map(dataset => [dataset.id, 0])))}>Disable all</button>
          <button className="button secondary" type="button"
            onClick={() => setWeights({ ...modeWeights[settings.mode], ...(custom ? { custom: 35 } : {}) })}>Reset weights</button>
        </div>
      </div>
      <div className="dataset-list">
        {source.map(dataset => <div className="dataset" key={dataset.id}>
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
                onChange={event => setWeights({ ...weights, [dataset.id]: event.target.valueAsNumber })} />
              <output aria-label={dataset.name + ' influence'}>{total ? Math.round(100 * (weights[dataset.id] ?? 0) / total) : 0}%</output>
            </>}
          </div>
          <div className="dataset-source">{dataset.source} · {dataset.language}</div>
        </div>)}
      </div>
    </section>
    <section className="panel large-panel" aria-labelledby="custom-title">
      <div className="section-top"><div><h2 id="custom-title">Custom corpus</h2><p>Paste words or import a text or CSV file. Use underscores to separate name parts, as in Mira_Voss. Your corpus stays on this device.</p></div></div>
      <form className="stack" onSubmit={event => { event.preventDefault(); save(draft, 'Pasted words') }}>
        <label>Training words<textarea rows={9} value={draft} maxLength={750000} placeholder="lumen, iris, vista…" onChange={event => setDraft(event.target.value)} /></label>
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
