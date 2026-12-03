import { useMemo, useState } from 'react'
import { matchesPreset, presetCatalog, presetSearchText } from '../corpus-library.ts'
import { Dialog } from './Dialog.tsx'

const featured = ['indian-given-names', 'birds', 'japanese-cities']
const choices = [
  ...featured.flatMap(id => presetCatalog.filter(({ dataset }) => dataset.id === id)),
  ...presetCatalog.filter(({ dataset }) => !featured.includes(dataset.id))
    .sort((first, second) => first.dataset.name.localeCompare(second.dataset.name, 'en')),
]

export function PresetPicker({ initial, close, generate, disabled }: {
  initial: string[]
  close: () => void
  generate: (ids: string[]) => void
  disabled: boolean
}) {
  const [selected, setSelected] = useState(initial)
  const [query, setQuery] = useState('')
  const normalized = presetSearchText(query)
  const matches = useMemo(() => choices.filter(item => matchesPreset(item, normalized)), [normalized])

  return <Dialog title="Browse presets" close={close}>
    <form className="dialog-content stack quick-preset-form" onSubmit={event => {
      event.preventDefault()
      if (selected.length && !disabled) generate(selected)
    }}>
      <p>Pick one list or mix several. Your Studio draft stays in place.</p>
      <label>Search presets
        <input type="search" value={query} maxLength={80} placeholder="Indian names, birds, Tokyo…"
          onChange={event => setQuery(event.target.value)} />
      </label>
      <fieldset className="quick-presets">
        <legend>Training lists</legend>
        <div className="quick-preset-options">
          {matches.length === 0 && <p role="status">No presets found. Try a theme, preset name, or training word.</p>}
          {matches.map(({ dataset }) => <label className="check" key={dataset.id}>
            <input type="checkbox" checked={selected.includes(dataset.id)} onChange={event => {
              setSelected(event.target.checked ? [...selected, dataset.id] : selected.filter(id => id !== dataset.id))
            }} />
            <bdi>{dataset.name}</bdi>
          </label>)}
        </div>
      </fieldset>
      <div className="quick-preset-footer">
        <p role="status">{selected.length === 1 ? '1 preset selected' : `${selected.length} presets selected`}</p>
        <button type="submit" className="button primary" disabled={!selected.length || disabled}>Generate from presets</button>
      </div>
    </form>
  </Dialog>
}
