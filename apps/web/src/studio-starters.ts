import type { Settings } from '../../../packages/core/types.ts'

type StudioStarter = { label: string } & (
  | { view: 'studio'; method: Settings['method']; mode?: Settings['mode'] }
  | { view: 'wordplay' }
)

export const studioStarters = {
  'brand-name-generator': { label: 'Brand Name Generator', view: 'studio', mode: 'Brand', method: 'hybrid' },
  'project-name-generator': { label: 'Project Name Generator', view: 'studio', mode: 'Project', method: 'hybrid' },
  'username-generator': { label: 'Username Generator', view: 'studio', mode: 'Username', method: 'blend' },
  'fantasy-name-generator': { label: 'Fantasy Name Generator', view: 'studio', mode: 'Fantasy', method: 'hybrid' },
  'person-name-generator': { label: 'Person Name Generator', view: 'studio', mode: 'Person', method: 'markov' },
  'place-name-generator': { label: 'Place Name Generator', view: 'studio', mode: 'Place', method: 'markov' },
  'markov-name-generator': { label: 'Markov Name Generator', view: 'studio', method: 'markov' },
  'family-name-generator': { label: 'Family Tree Name Generator', view: 'studio', method: 'family' },
  'name-dna': { label: 'Name DNA', view: 'studio', method: 'dna' },
  'meaningful-name-generator': { label: 'Meaning Discovery', view: 'studio', method: 'meaning' },
  'wordplay-lab': { label: 'Wordplay Lab', view: 'wordplay' },
} as const satisfies Record<string, StudioStarter>

export type StarterId = keyof typeof studioStarters

export function readStudioStarter(search: string): StudioStarter | undefined {
  const id = new URLSearchParams(search).get('start')
  if (id && Object.hasOwn(studioStarters, id)) return studioStarters[id as StarterId]
}
