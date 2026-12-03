import { useState } from 'react'
import { corpusMixLabels } from '../corpus-library.ts'
import { useStudio } from '../store.ts'

export function CorpusCombinations({ included, notify }: { included: number; notify: (text: string) => void }) {
  const { settings, setCorpusMix, corpusCombinations, saveCorpusCombination, loadCorpusCombination, removeCorpusCombination } = useStudio()
  const [name, setName] = useState('')
  const [selected, setSelected] = useState('')
  const [saving, setSaving] = useState(false)
  const combination = corpusCombinations.find(item => item.id === selected)
  const existing = corpusCombinations.some(item => item.name.toLowerCase() === name.trim().toLowerCase())

  return <section className="panel large-panel stack" aria-labelledby="corpus-combinations">
    <h2 id="corpus-combinations">Corpus combinations</h2>
    <p className="field-hint">Save which lists are included, their weights, and how they combine.</p>
    <label>Mix method<select value={settings.mix} onChange={event => setCorpusMix(event.target.value as typeof settings.mix)}>
      {Object.entries(corpusMixLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select></label>
    <form className="stack" onSubmit={async event => {
      event.preventDefault()
      if (!name.trim() || saving) return
      setSaving(true)
      const saved = await saveCorpusCombination(name)
      setSaving(false)
      if (saved) setName('')
      notify(saved ? 'Corpus combination saved.' : 'This combination is saved for this tab only.')
    }}>
      <label>Combination name<input value={name} maxLength={64} dir="auto" onChange={event => setName(event.target.value)} /></label>
      <div className="button-row">
        <button type="submit" className="button secondary" disabled={saving || !name.trim()}>
          {existing ? 'Update combination' : 'Save combination'}
        </button>
        <span className="field-hint">{included} {included === 1 ? 'list' : 'lists'} included</span>
      </div>
    </form>
    {!!corpusCombinations.length && <>
      <label>Saved combination<select value={combination?.id ?? ''} onChange={event => setSelected(event.target.value)}>
        <option value="">Choose a combination</option>
        {corpusCombinations.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
      </select></label>
      {combination && <>
        <p className="field-hint">{corpusMixLabels[combination.mix]} · {Object.keys(combination.weights).length} {Object.keys(combination.weights).length === 1 ? 'list' : 'lists'}</p>
        <div className="button-row">
          <button type="button" className="button primary" onClick={() => {
            loadCorpusCombination(combination.id)
            notify(`Loaded ${combination.name}.`)
          }}>Load combination</button>
          <button type="button" className="button quiet" onClick={() => {
            removeCorpusCombination(combination.id)
            setSelected('')
          }}>Delete combination</button>
        </div>
      </>}
    </>}
  </section>
}
