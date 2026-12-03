import { Sparkles, Square } from 'lucide-react'
import { wordplayTechniques, type Settings, type WordplayMode } from '../../../../packages/core/index.ts'
import { PackSuggestion, techniquePack } from './PackSuggestion.tsx'

const hints: Record<WordplayMode, string> = {
  all: 'Try a few related words, such as “camera, sync, capture, archive”.',
  portmanteau: 'Enter two words to blend. Try “camera, camaraderie”.',
  embedded: 'Try “art, smart”, or enter a short word and use Open English WordNet to find longer spellings that contain it.',
  double: 'Give the brief two themes. Try “heartbeat” for a tool about music and the heart. Install Open English WordNet for dictionary meanings.',
  phonetic: 'Try “night, watch”. Install the CMU Pronouncing Dictionary from Corpora for homophones.',
  compound: 'Enter words with meanings you want to keep intact. Try “moon, lantern, grove”.',
  rhyme: 'Enter words you want to combine, such as “light, night”. Install the CMU Pronouncing Dictionary to find rhymes.',
  metaphor: 'Describe an idea with an image or analogy. Try “repair, reuse” with the Naming Metaphors pack.',
  acronym: 'Enter a phrase, such as “Local Archive and Sync Toolkit”. Use a shorter minimum length for two- or three-letter initials.',
  variation: 'Try “photo” for a sound-inspired respelling or “camera” for a short form with a minimum length of 3.',
}

export function WordplayLab({ settings, update, mode, selectMode, run, cancel, busy, disabled, openCorpora }:
  { settings: Settings; update: (update: Partial<Settings>) => void; mode: WordplayMode; selectMode: (mode: WordplayMode) => void
    run: () => void; cancel: () => void; busy: boolean; disabled: boolean; openCorpora: () => void }) {
  return <section className="panel brief-panel" aria-labelledby="wordplay-title">
    <div className="brief-heading"><div><h2 id="wordplay-title">Wordplay brief</h2>
      <p>Edits to this brief and its inspiration words also update Studio.</p></div></div>
    <form className="brief-form" onSubmit={event => { event.preventDefault(); run() }}>
      <label>Technique
        <select value={mode} onChange={event => selectMode(event.target.value as WordplayMode)} aria-describedby="wordplay-hint">
          <option value="all">Mix techniques</option>
          {Object.entries(wordplayTechniques).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
        </select>
      </label>
      <p id="wordplay-hint" className="field-hint">{hints[mode]}</p>
      {techniquePack[mode] && <PackSuggestion id={techniquePack[mode]} openCorpora={openCorpora} />}
      <div className="input-group">
        <label htmlFor="wordplay-inspiration">Inspiration words</label>
        <textarea id="wordplay-inspiration" rows={2} maxLength={600} value={settings.words}
          onChange={event => update({ words: event.target.value })} />
      </div>
      <div className="input-group">
        <label htmlFor="wordplay-brief">Describe it (optional)</label>
        <textarea id="wordplay-brief" rows={3} maxLength={1500} value={settings.brief}
          onChange={event => update({ brief: event.target.value })} />
      </div>
      <div className="field-grid">
        <label>Minimum length<input type="number" min={1} max={40} value={Number.isFinite(settings.min) ? settings.min : ''}
          onChange={event => update({ min: event.target.valueAsNumber })} /></label>
        <label>Minimum novelty (%)<input type="number" min={0} max={100} value={Number.isFinite(settings.novelty) ? settings.novelty : ''}
          onChange={event => update({ novelty: event.target.valueAsNumber })} /></label>
      </div>
      {busy ? <button className="button primary generate" type="button" onClick={event => {
        event.preventDefault()
        cancel()
      }}>
        <Square size={15} aria-hidden="true" /> Stop generation
      </button> : <button className="button primary generate" type="submit" disabled={disabled}>
        <Sparkles size={18} aria-hidden="true" /> Generate wordplay
      </button>}
      <button type="button" className="button quiet align-start" onClick={openCorpora}>Manage lexical packs</button>
    </form>
  </section>
}
