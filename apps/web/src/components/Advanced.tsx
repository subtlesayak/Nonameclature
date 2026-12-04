import { ChevronDown, Dices, SlidersHorizontal } from 'lucide-react'
import type { Scores, Settings } from '../../../../packages/core/index.ts'
import { NameFormat } from './NameFormat.tsx'
import { scoreLabels } from './scoreLabels.ts'

const numberFields = [
  ['count', 'Result count', 1, 48, 1], ['timeLimit', 'Processing limit (s)', 1, 20, 1],
  ['min', 'Minimum length', 1, 40, 1], ['max', 'Maximum length', 1, 48, 1],
  ['order', 'Markov order', 1, 5, 1], ['prior', 'Smoothing (prior)', 0, 1, 0.01],
  ['syllables', 'Syllables (0 = any)', 0, 6, 1], ['novelty', 'Minimum novelty (%)', 0, 100, 1],
] as const
const textFields = [
  ['starts', 'Starts with'], ['ends', 'Ends with'], ['includes', 'Includes'], ['excludes', 'Excludes'],
  ['regex', 'Regular expression'], ['target', 'Similar to'],
] as const

export function Advanced({ settings, update, setRankingWeight, randomize, seedLocked, lockSeed, generationDisabled }: {
  settings: Settings; update: (settings: Partial<Settings>) => void; randomize: (count: number) => void
  setRankingWeight: (key: keyof Scores, value: number) => void
  seedLocked: boolean; lockSeed: (checked: boolean) => void
  generationDisabled: boolean
}) {
  return <details className="disclosure">
    <summary><SlidersHorizontal size={17} aria-hidden="true" /> Advanced controls <ChevronDown className="chevron" size={16} aria-hidden="true" /></summary>
    <div className="disclosure-content">
      <label>Seed<span className="input-action">
        <input maxLength={120} value={settings.seed} onChange={event => update({ seed: event.target.value })} />
      </span></label>
      <label className="check"><input type="checkbox" checked={seedLocked} onChange={event => lockSeed(event.target.checked)} /> Lock seed</label>
      <button type="button" className="button secondary align-start" onClick={() => update({ seed: crypto.randomUUID().slice(0, 8) })}><Dices size={17} aria-hidden="true" /> Randomize seed</button>
      <div className="field-grid">
        {settings.method === 'markov' && <NameFormat parts={settings.markovParts} change={markovParts => update({ markovParts })} />}
        {numberFields.map(([key, label, min, max, step]) => <label key={key}>{label}
          <input type="number" min={min} max={max} step={step} value={Number.isFinite(settings[key]) ? settings[key] : ''}
            aria-describedby={key === 'syllables' ? 'syllable-filter-hint' : undefined}
            onChange={event => update({ [key]: event.target.valueAsNumber })} />
        </label>)}
        {textFields.map(([key, label]) => <label key={key}>{label}
          <input maxLength={key === 'regex' ? 120 : 48} value={settings[key]} onChange={event => update({ [key]: event.target.value })} />
        </label>)}
        <label>Minimum similarity (%)
          <input type="number" min={0} max={100} value={Number.isFinite(settings.similarity) ? settings.similarity : ''}
            onChange={event => update({ similarity: event.target.valueAsNumber })} />
        </label>
        <label>Corpus combination
          <select value={settings.mix} onChange={event => update({ mix: event.target.value as Settings['mix'] })}>
            <option value="weighted">Weighted</option><option value="append">Append words</option><option value="join">Join by position</option>
          </select>
        </label>
      </div>
      <p className="field-hint" id="syllable-filter-hint">Set Syllables to 0 to include names without a syllable count.</p>
      <label className="check"><input type="checkbox" checked={settings.backoff} onChange={event => update({ backoff: event.target.checked })} /> Back off to shorter patterns</label>
      <fieldset className="rank-controls">
        <legend>Ranking weights</legend>
        {scoreLabels.map(([key, label]) => <label key={key}>
          <span>{label} <output>{settings.ranking[key]}</output></span>
          <input type="range" min={0} max={100} value={settings.ranking[key]}
            onChange={event => setRankingWeight(key, event.target.valueAsNumber)} />
        </label>)}
      </fieldset>
      <label>Semantic influence
        <input type="range" min={0} max={100} step={5} value={settings.semanticInfluence}
          aria-describedby="semantic-influence-hint" onChange={event => update({ semanticInfluence: event.target.valueAsNumber })} />
        <output>{settings.semanticInfluence}%</output>
      </label>
      <p id="semantic-influence-hint" className="field-hint">Sets how strongly a local semantic model affects relevance. Download and enable a model in Corpora.</p>
      <div className="button-row">
        <button type="button" className="button secondary" disabled={generationDisabled} onClick={() => randomize(1)}>Random corpus</button>
        <button type="button" className="button secondary" disabled={generationDisabled} onClick={() => randomize(2)}>Random pair</button>
      </div>
    </div>
  </details>
}
