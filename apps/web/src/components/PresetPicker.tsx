import { useId, useMemo, useState, type ReactNode } from 'react'
import { corpusFragmentWords, usableSyllableParts } from '../../../../packages/core/engines.ts'
import { engineNames, type Settings } from '../../../../packages/core/index.ts'
import { matchesPreset, presetCatalog, presetSearchText } from '../corpus-library.ts'
import { Dialog } from './Dialog.tsx'
import { NameFormat } from './NameFormat.tsx'

const featured = ['indian-given-names', 'birds', 'japanese-cities']
const choices = [
  ...featured.flatMap(id => presetCatalog.filter(({ dataset }) => dataset.id === id)),
  ...presetCatalog.filter(({ dataset }) => !featured.includes(dataset.id))
    .sort((first, second) => first.dataset.name.localeCompare(second.dataset.name, 'en')),
]

const presetMethodHelp = {
  markov: 'Learns spelling patterns from the presets.',
  blend: 'Blends two preset words into one word.',
  syllable: 'Rearranges syllable-like pieces into one word.',
}
export type PresetMethod = keyof typeof presetMethodHelp
const presetMethods = Object.keys(presetMethodHelp) as PresetMethod[]
type PresetParts = Settings['markovParts']

function availableMethods(ids: string[]): Record<PresetMethod, boolean> {
  const lists = choices.filter(({ dataset }) => ids.includes(dataset.id))
    .map(({ dataset }) => corpusFragmentWords(dataset.words))
  return {
    markov: true,
    blend: !lists.length || lists.every(words => words.length > 0) && new Set(lists.flat()).size >= 2,
    syllable: lists.every(words => usableSyllableParts(words).length > 0),
  }
}

function PresetControls({ method, changeMethod, parts, changeParts, available, disabled, children }: {
  method: PresetMethod; changeMethod: (method: PresetMethod) => void
  parts: PresetParts; changeParts: (parts: PresetParts) => void
  available: Record<PresetMethod, boolean>; disabled: boolean; children: ReactNode
}) {
  const hint = useId()
  return <div className="preset-method">
    <div className="field-grid">
      <label>Preset method
        <select value={method} aria-describedby={hint} disabled={disabled}
          onChange={event => changeMethod(event.target.value as PresetMethod)}>
          {presetMethods.map(option => <option key={option} value={option} disabled={!available[option]}>
            {engineNames[option]}
          </option>)}
        </select>
      </label>
      <NameFormat parts={method === 'markov' ? parts : 1} change={changeParts} disabled={disabled || method !== 'markov'} />
    </div>
    {children}
    <p className="field-hint" id={hint}>{!available[method] ? 'Choose Markov or remove the incompatible preset.'
      : !available.blend || !available.syllable ? 'Some methods require usable Latin-letter words in each preset.'
        : presetMethodHelp[method]}</p>
  </div>
}

function updateSelection(ids: string[], id: string, include: boolean) {
  return include ? [...ids, id] : ids.filter(value => value !== id)
}

export function QuickPresets({ selected, select, method, changeMethod, parts, changeParts, browse, generate, disabled, cancel }: {
  selected: string[]
  select: (ids: string[]) => void
  method: PresetMethod
  changeMethod: (method: PresetMethod) => void
  parts: PresetParts
  changeParts: (parts: PresetParts) => void
  browse: () => void
  generate: () => void
  disabled: boolean
  cancel?: () => void
}) {
  const available = useMemo(() => availableMethods(selected), [selected])
  return <section className="quick-start" aria-labelledby="quick-start-title">
    <div className="quick-start-heading">
      <h2 id="quick-start-title" tabIndex={-1}>Start with a preset</h2>
      <button type="button" className="button quiet quick-start-browse" aria-label="Browse all presets"
        disabled={disabled} onClick={browse}>All presets</button>
    </div>
    <fieldset className="quick-start-options" aria-labelledby="quick-start-title" disabled={disabled}>
      {choices.filter(({ dataset }) => featured.includes(dataset.id) || selected.includes(dataset.id)).map(({ dataset }) =>
        <label className="check" key={dataset.id}>
          <input type="checkbox" checked={selected.includes(dataset.id)}
            onChange={event => select(updateSelection(selected, dataset.id, event.target.checked))} />
          <bdi>{dataset.name}</bdi>
        </label>)}
    </fieldset>
    <PresetControls method={method} changeMethod={changeMethod} parts={parts} changeParts={changeParts}
      available={available} disabled={disabled}>
      {cancel ? <button type="button" className="button primary quick-start-generate" onClick={cancel}>Stop generation</button>
        : <button type="button" className="button primary quick-start-generate" disabled={!selected.length || !available[method] || disabled}
          onClick={generate}>Generate from presets</button>}
    </PresetControls>
  </section>
}

export function PresetPicker({ initial, initialMethod, initialParts, close, generate, disabled }: {
  initial: string[]
  initialMethod: PresetMethod
  initialParts: PresetParts
  close: () => void
  generate: (ids: string[], method: PresetMethod, parts: PresetParts) => void
  disabled: boolean
}) {
  const [selected, setSelected] = useState(initial)
  const [method, setMethod] = useState(initialMethod)
  const [parts, setParts] = useState(initialParts)
  const [query, setQuery] = useState('')
  const normalized = presetSearchText(query)
  const matches = useMemo(() => choices.filter(item => matchesPreset(item, normalized)), [normalized])
  const available = useMemo(() => availableMethods(selected), [selected])
  const canGenerate = selected.length > 0 && available[method] && !disabled

  return <Dialog title="All presets" close={close}>
    <form className="dialog-content stack quick-preset-form" onSubmit={event => {
      event.preventDefault()
      if (canGenerate) generate(selected, method, parts)
    }}>
      <label>Search presets
        <input type="search" value={query} maxLength={80} placeholder="Indian names, birds, Tokyo…"
          onChange={event => setQuery(event.target.value)} />
      </label>
      <fieldset className="quick-presets">
        <legend>Training lists</legend>
        <div className="quick-preset-options">
          {matches.length === 0 && <p role="status">No presets found. Try a theme, preset name, or training word.</p>}
          {matches.map(({ dataset }) => <label className="check" key={dataset.id}>
            <input type="checkbox" checked={selected.includes(dataset.id)}
              onChange={event => setSelected(updateSelection(selected, dataset.id, event.target.checked))} />
            <bdi>{dataset.name}</bdi>
          </label>)}
        </div>
      </fieldset>
      <PresetControls method={method} changeMethod={setMethod} parts={parts} changeParts={setParts}
        available={available} disabled={disabled}>
        <div className="quick-preset-footer">
          <p role="status">{selected.length === 1 ? '1 preset selected' : `${selected.length} presets selected`}</p>
          <button type="submit" className="button primary" disabled={!canGenerate}>Generate from presets</button>
        </div>
      </PresetControls>
    </form>
  </Dialog>
}
