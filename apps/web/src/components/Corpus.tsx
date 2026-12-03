import { useMemo, useRef, useState } from 'react'
import { BookOpen, ChevronDown, FileUp, X } from 'lucide-react'
import type { Dataset } from '../../../../packages/core/types.ts'
import { importCorpus, importCorpusColumn, maxCorpusFileSize, parseCorpusCsv, presetCategories, studioDatasets, themedPresets, type PresetCategory } from '../../../../packages/datasets/index.ts'
import { corpusDraftFor } from '../corpus-library.ts'
import { useStudio } from '../store.ts'
import { CorpusCombinations } from './CorpusCombinations.tsx'
import { Dialog } from './Dialog.tsx'
import { LexicalPacks } from './LexicalPacks.tsx'

const presetGroups = Object.entries(presetCategories) as [PresetCategory, string][]
const searchText = (value: string) => value.toLowerCase().normalize('NFD').replace(/(?<=\p{Script=Latin})\p{M}+/gu, '')
const nameHeaders = new Set(['name', 'names', 'full name', 'first name', 'given name', 'word', 'words'])
type CsvImport = { editorId: string; rows: string[][]; filename: string; columns: number; column: number; hasHeader: boolean }

export function Corpus({ notify, usePreset, generationDisabled }: {
  notify: (message: string) => void
  usePreset: (dataset: Dataset) => void
  generationDisabled: boolean
}) {
  const studio = useStudio()
  const { corpusEditorId, customCorpora, editCorpusDraft, weights, setCorpusWeight, setCorpusEnabled, disableCorpora, resetWeights, settings } = studio
  const draft = corpusDraftFor(studio, corpusEditorId)
  const editing = customCorpora.find(corpus => corpus.id === corpusEditorId)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<PresetCategory | 'all' | 'included'>('all')
  const [csvImport, setCsv] = useState<CsvImport>()
  const csv = csvImport?.editorId === corpusEditorId ? csvImport : undefined
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState<Dataset>()
  const fileRequest = useRef(0)
  const preview = useMemo<{ corpus?: Dataset; error?: string } | undefined>(() => {
    if (!csv) return
    try {
      return { corpus: importCorpusColumn(csv.rows, csv.filename, csv.column, csv.hasHeader) }
    } catch (error) {
      return { error: error instanceof Error ? error.message : 'Unable to read this column.' }
    }
  }, [csv])
  const source = [
    ...[...studioDatasets, ...customCorpora].map(dataset => ({ category: 'studio' as const, dataset })),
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

  async function save(dataset: Dataset) {
    setSaving(true)
    setCsv(undefined)
    setError('')
    const saved = await studio.saveCustomCorpus(corpusEditorId, draft.name, dataset)
    setSaving(false)
    if (saved !== 'saved') {
      setError(saved === 'duplicate' ? 'A corpus already uses that name. Choose a different name.' : saved === 'missing'
        ? 'This corpus was removed in another tab. Choose a corpus or start a new one.'
        : 'This change will last until you close or reload this tab.')
      return
    }
    notify(`Saved ${dataset.words.length} training words.`)
  }

  function applyDraft() {
    try {
      fileRequest.current++
      const corpus = importCorpus(draft.words, 'Pasted words')
      const unchanged = editing && corpus.words.length === editing.words.length && corpus.words.every((word, index) => word === editing.words[index])
      void save(unchanged ? editing : corpus)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Unable to read the corpus. Try a plain text file.')
    }
  }

  async function importFile(file: File) {
    const request = ++fileRequest.current
    setCsv(undefined)
    setError('')
    if (file.size > maxCorpusFileSize) { setError('Choose a text file smaller than 750 KB.'); return }
    try {
      const contents = await file.text()
      if (request !== fileRequest.current) return
      if (/\.csv$/iu.test(file.name) || file.type === 'text/csv') {
        const rows = parseCorpusCsv(contents)
        const nameColumn = rows[0]?.findIndex(header => nameHeaders.has(header.trim().toLowerCase().replace(/[_-]+/gu, ' '))) ?? -1
        if (rows.length > 1 || nameColumn >= 0 || (rows.length && /[\r\n]/u.test(contents.trimEnd()))) {
          const columns = rows.reduce((maximum, row) => Math.max(maximum, row.length), 0)
          setCsv({ editorId: corpusEditorId, rows, filename: file.name, columns, column: Math.max(0, nameColumn), hasHeader: nameColumn >= 0 })
          return
        }
      }
      await save(importCorpus(contents, file.name))
    } catch (error) {
      if (request === fileRequest.current) setError(error instanceof Error ? error.message : 'Unable to read this file.')
    }
  }

  return <div className="corpora-view">
    <div className="corpus-layout">
      <section className="panel large-panel" aria-labelledby="mixer-title">
        <div className="section-top"><div><h2 id="mixer-title">Name data presets</h2>
          <p>Choose Use in Markov to work with one list. Select Include on several lists to mix them.{weighted && ' The percentages show their relative weights.'}</p></div>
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
                    <div className="dataset-actions">
                      <label className="check">
                        <input type="checkbox" aria-label={'Include ' + dataset.name} checked={(weights[dataset.id] ?? 0) > 0}
                          onChange={event => setCorpusEnabled(dataset.id, event.target.checked)} /> Include
                      </label>
                      <button className="button secondary" type="button"
                        aria-label={`Use in Markov with ${dataset.name}`} disabled={generationDisabled}
                        onClick={() => usePreset(dataset)}>Use in Markov</button>
                    </div>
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
      <div className="stack">
      <section className="panel large-panel" aria-labelledby="custom-title">
        <div className="section-top"><div><h2 id="custom-title">Custom corpora</h2><p>Save your own training lists from pasted words or a text or CSV file. Use underscores to separate name parts, as in Mira_Voss.</p></div></div>
        <form className="stack" aria-busy={saving} onSubmit={event => { event.preventDefault(); if (!saving) applyDraft() }}>
          {!!customCorpora.length && <label>Corpus to edit<select value={corpusEditorId} disabled={saving} onChange={event => {
            fileRequest.current++
            setCsv(undefined)
            setError('')
            studio.selectCorpusEditor(event.target.value)
          }}><option value="">New corpus</option>
            {customCorpora.map(corpus => <option value={corpus.id} key={corpus.id}>{corpus.name}</option>)}
          </select></label>}
          <label>Corpus name<input value={draft.name} readOnly={saving} maxLength={64} placeholder="Custom corpus" dir="auto"
            onChange={event => editCorpusDraft(corpusEditorId, { name: event.target.value })} /></label>
          <label>Training words<textarea rows={7} value={draft.words} readOnly={saving} maxLength={maxCorpusFileSize} placeholder="lumen, iris, vista…" dir="auto"
            onChange={event => editCorpusDraft(corpusEditorId, { words: event.target.value })} /></label>
          <div className="button-row">
            <button className="button primary" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Use these words'}</button>
            <label className="button secondary file-button"><FileUp size={16} aria-hidden="true" /> Import file
              <input type="file" disabled={saving} accept=".txt,.csv,text/plain,text/csv" onChange={event => {
                const file = event.target.files?.[0]
                event.target.value = ''
                if (file) void importFile(file)
              }} />
            </label>
          </div>
          {csv && <fieldset className="stack">
            <legend>Import CSV column</legend>
            <label className="check"><input type="checkbox" checked={csv.hasHeader}
              onChange={event => setCsv({ ...csv, hasHeader: event.target.checked })} /> First row contains headers</label>
            <div className="input-group">
              <label htmlFor="csv-column">CSV column</label>
              {csv.columns <= 100 ? <select id="csv-column" value={csv.column}
                onChange={event => setCsv({ ...csv, column: Number(event.target.value) })}>
                {Array.from({ length: csv.columns }, (_, index) => {
                  const header = csv.hasHeader ? csv.rows[0][index]?.trim() : undefined
                  return <option key={index} value={index}>Column {index + 1}{header && ' · ' + header.slice(0, 80)}</option>
                })}
              </select> : <>
                <input id="csv-column" type="number" min={1} max={csv.columns}
                  value={Number.isNaN(csv.column) ? '' : csv.column + 1} aria-describedby="csv-column-range"
                  onChange={event => setCsv({ ...csv, column: event.target.valueAsNumber - 1 })} />
                <span className="field-hint" id="csv-column-range">Enter a column number from 1 to {csv.columns}.</span>
              </>}
            </div>
            <p className="field-hint" aria-live="polite">{preview?.corpus
              ? `${preview.corpus.words.length} names to import · ${preview.corpus.words.slice(0, 3).join(', ')}`
              : preview?.error}</p>
            <div className="button-row">
              <button type="button" className="button primary" disabled={!preview?.corpus}
                onClick={() => { if (preview?.corpus) void save(preview.corpus) }}>Import column</button>
              <button type="button" className="button secondary" onClick={() => setCsv(undefined)}>Cancel import</button>
            </div>
          </fieldset>}
          {error && <p className="error" role="alert">{error}</p>}
          {editing && <button type="button" className="button quiet align-start" disabled={saving} onClick={() => setDeleting(editing)}>
            <X size={16} aria-hidden="true" /> Delete corpus</button>}
        </form>
      </section>
      <CorpusCombinations notify={notify} included={included} />
      </div>
    </div>
    <LexicalPacks notify={notify} />
    {deleting && <Dialog title="Delete custom corpus" close={() => setDeleting(undefined)}>
      <div className="dialog-content stack"><p>Delete <bdi>{deleting.name}</bdi> and remove it from saved combinations?</p>
        <div className="button-row">
          <button type="button" className="button secondary" onClick={() => setDeleting(undefined)}>Cancel</button>
          <button type="button" className="button primary" onClick={() => {
            fileRequest.current++
            setCsv(undefined)
            setError('')
            studio.removeCustomCorpus(deleting.id)
            setDeleting(undefined)
          }}>Delete corpus</button>
        </div>
      </div>
    </Dialog>}
  </div>
}
