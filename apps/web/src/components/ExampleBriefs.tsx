import type { Settings } from '../../../../packages/core/index.ts'

type Example = Pick<Settings, 'mode' | 'brief' | 'words' | 'method' | 'tone'> & {
  title: string
  vocabularyLanguage?: string
}

const examples: Example[] = [
  { title: 'Repair workshop', mode: 'Brand', brief: 'A community workshop for repairing worn objects and reusing materials.',
    words: 'repair, reuse, stitch', method: 'wordplay', tone: 'Elegant & warm' },
  { title: 'Camera sync app', mode: 'Project', brief: 'An open-source app that connects cameras across manufacturers.',
    words: 'camera, optics, sync, together', method: 'hybrid', tone: 'Clean & direct' },
  { title: 'Trail journal', mode: 'Username', brief: 'A hiking log that records short memories from coastal walks.',
    words: 'headland, tide, path, journal', method: 'blend', tone: 'Clever & playful' },
  { title: 'Moonlit library', mode: 'Fantasy', brief: 'A Japanese-inspired library where stories appear under moonlight.',
    words: 'moon, light, story', method: 'roots', tone: 'Elegant & warm', vocabularyLanguage: 'ja' },
]

export function ExampleBriefs({ apply, disabled }: {
  apply: (settings: Partial<Settings> & Pick<Settings, 'mode'>) => void; disabled: boolean
}) {
  return <details className="disclosure example-briefs">
    <summary>Example briefs</summary>
    <div className="disclosure-content">
      <p className="field-hint">Choose an example to fill the brief and inspiration fields.</p>
      <div className="field-grid">
        {examples.map(({ title, vocabularyLanguage = 'en', ...settings }) => <button key={title} type="button"
          disabled={disabled} className="button secondary"
          onClick={() => apply({ ...settings, vocabularyLanguage, vocabularyScript: 'latin' })}>{title}</button>)}
      </div>
    </div>
  </details>
}
