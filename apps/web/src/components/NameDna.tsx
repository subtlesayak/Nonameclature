import { nameDnaAdherence, nameDnaAdherenceLevels, nameDnaDraftLimit, nameDnaExampleLimit,
  type analyzeNameDna, type NameDnaAdherence } from '../../../../packages/core/index.ts'
import type { NameDnaDraft, NameDnaEdit } from '../store.ts'

const showRange = ([min, max]: [number, number]) => min === max ? String(min) : `${min}–${max}`
const styles: Record<NameDnaAdherence, { label: string; hint: string }> = {
  flexible: { label: 'Flexible', hint: 'Explore more spellings while keeping some patterns from your examples.' },
  balanced: { label: 'Balanced', hint: 'Keep a mix of familiar patterns and new spellings.' },
  close: { label: 'Close', hint: 'Favor names that closely match the examples’ patterns. This can return fewer names.' },
}

export function NameDna({ draft, analysis, minimumLength, update, load, save, remove }: {
  draft: NameDnaDraft
  analysis: ReturnType<typeof analyzeNameDna>
  minimumLength: number
  update: (update: NameDnaEdit) => void
  load: (id: string) => void
  save: () => void
  remove: () => void
}) {
  const active = draft.profiles.find(profile => profile.id === draft.profileId)
  const name = draft.profileName.trim()
  const duplicate = draft.profiles.some(profile => profile.id !== active?.id && profile.name.toLowerCase() === name.toLowerCase())
  const unchanged = active?.name === name && active?.examples === draft.examples
    && active.avoid === draft.avoid && active.adherence === draft.adherence

  return <fieldset className="name-dna">
    <legend>Name DNA</legend>
    <div className="input-group">
      <label htmlFor="dna-examples">Example names</label>
      <textarea id="dna-examples" rows={3} autoComplete="off" spellCheck={false} dir="auto" maxLength={nameDnaDraftLimit}
        aria-describedby="dna-examples-hint" value={draft.examples} placeholder="Milo, Nico, Luca"
        onChange={event => update({ examples: event.target.value })} />
    </div>
    <p id="dna-examples-hint">Enter up to {nameDnaExampleLimit} names separated by commas or new lines. Use at least two distinct names in the same script.</p>
    <label className="check"><input type="checkbox" checked={draft.learn}
      onChange={event => update({ learn: event.target.checked })} /> Learn from recent favorites</label>
    {draft.learn && <p>{analysis.learned ? `${analysis.learned} recent favorites match the scripts in this run.`
      : 'Save names to Favorites to use them as examples here.'}</p>}
    {analysis.length && analysis.parts && <dl className="dna-patterns" aria-label="Patterns in your examples">
      <div><dt>Name length</dt><dd>{showRange(analysis.length)}</dd></div>
      <div><dt>Word parts</dt><dd>{showRange(analysis.parts)}</dd></div>
      {analysis.vowelGroups && <div><dt>Vowel groups</dt><dd>{showRange(analysis.vowelGroups)}</dd></div>}
      {analysis.repeatedEnding && <div><dt>Common ending</dt><dd><bdi>{analysis.repeatedEnding}</bdi></dd></div>}
    </dl>}
    {analysis.length && minimumLength > analysis.length[1]
      && <p>For names as short as these examples, lower Minimum length in Advanced controls.</p>}
    <div className="input-group">
      <label htmlFor="dna-style">Style match</label>
      <select id="dna-style" aria-describedby="dna-style-hint" value={draft.adherence}
        onChange={event => update({ adherence: nameDnaAdherence(event.target.value) })}>
        {nameDnaAdherenceLevels.map(level => <option key={level} value={level}>{styles[level].label}</option>)}
      </select>
      <p id="dna-style-hint">{styles[draft.adherence].hint}</p>
    </div>
    <div className="input-group">
      <label htmlFor="dna-avoid">Names to avoid (optional)</label>
      <textarea id="dna-avoid" rows={2} autoComplete="off" spellCheck={false} dir="auto" maxLength={nameDnaDraftLimit}
        aria-describedby="dna-avoid-hint" value={draft.avoid} onChange={event => update({ avoid: event.target.value })} />
      <p id="dna-avoid-hint">Use the same script as your examples. Separate up to {nameDnaExampleLimit} names with commas or new lines.</p>
    </div>
    <details className="dna-profiles">
      <summary>Naming profiles{active && <> · <bdi>{active.name}</bdi></>}</summary>
      <div className="stack">
        {!!draft.profiles.length && <div className="input-group">
          <label htmlFor="dna-saved-profile">Saved profile</label>
          <select id="dna-saved-profile" value={draft.profileId} onChange={event => load(event.target.value)}>
            <option value="">Current draft</option>
            {draft.profiles.map(profile => <option key={profile.id} value={profile.id}>{profile.name}</option>)}
          </select>
        </div>}
        <label>Profile name<input dir="auto" maxLength={64} value={draft.profileName} placeholder="Short two-part names"
          aria-invalid={duplicate || undefined} aria-describedby={duplicate ? 'duplicate-profile-name' : undefined}
          onChange={event => update({ profileName: event.target.value })} /></label>
        {duplicate && <p id="duplicate-profile-name">Choose a different name for this profile.</p>}
        <div className="button-row">
          <button type="button" className="button secondary" disabled={!name || !draft.examples.trim() || duplicate || unchanged}
            onClick={save}>{active ? 'Update profile' : 'Save profile'}</button>
          {active && <button type="button" className="button quiet" onClick={remove}>Remove profile</button>}
        </div>
        <p>Profiles save both lists and your style match in this browser.</p>
      </div>
    </details>
  </fieldset>
}
