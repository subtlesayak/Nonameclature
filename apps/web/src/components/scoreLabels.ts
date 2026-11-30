import type { Scores } from '../../../../packages/core/index.ts'

export const scoreLabels = [
  ['relevance', 'Semantic relevance'], ['pronunciation', 'Pronounceability'],
  ['novelty', 'Novelty'], ['brevity', 'Brevity'], ['memorability', 'Memorability'],
] as const satisfies readonly (readonly [keyof Scores, string])[]
