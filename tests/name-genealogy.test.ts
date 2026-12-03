import { describe, expect, it } from 'vitest'
import { defaultSettings } from '../packages/core/index.ts'
import { nameOrigin, savedAncestry, trackVariations, type NameGenealogy, type StudioResult } from '../apps/web/src/name-genealogy.ts'
import type { Workspace } from '../apps/web/src/store.ts'
import { createWorkspaceBackup, parseWorkspaceBackup } from '../apps/web/src/workspace-backup.ts'

const result = (name: string, originId?: string): StudioResult => ({
  name, originId, method: 'mutation', sources: [], explanation: '', score: 0,
  scores: { relevance: 0, pronunciation: null, novelty: 0, brevity: 0, memorability: 0 },
})

const workspace = (items: StudioResult[], genealogy?: NameGenealogy): Workspace => ({
  settings: defaultSettings, weights: {}, weightOverrides: {}, customCorpora: [], corpusDrafts: {}, corpusEditorId: '',
  corpusCombinations: [], collections: [{ id: 'favorites', name: 'Favorites', items }], previousWeights: {}, history: [],
  seedLocked: false, familyNames: '', semanticRanking: false, genealogy,
  nameDna: { examples: '', avoid: '', adherence: 'balanced', profileId: '', profileName: '', learn: false, profiles: [] },
})

describe('name genealogy backups', () => {
  it('keeps every ancestor of a saved variation after other history is cleared', () => {
    const root = result('Marlena', '00000000-0000-4000-8000-000000000001')
    const first = result('Marlen', '00000000-0000-4000-8000-000000000002')
    const second = result('Marline', '00000000-0000-4000-8000-000000000003')
    const sibling = result('Marlen', '00000000-0000-4000-8000-000000000004')
    const firstRun = trackVariations({}, nameOrigin(root), [first, sibling])
    const secondRun = trackVariations(firstRun, nameOrigin(first), [second])
    const kept = savedAncestry(secondRun, [second])
    expect(Object.keys(kept)).toEqual([second.originId, first.originId, root.originId])
    const restored = parseWorkspaceBackup(createWorkspaceBackup(workspace([second], kept)))
    expect(restored.genealogy?.[second.originId!].parentId).toBe(first.originId)
    expect(restored.genealogy?.[first.originId!].parentId).toBe(root.originId)
  })

  it('opens older backups and rejects cyclic references in new ones', () => {
    const earlier = createWorkspaceBackup(workspace([result('Marlena')]))
    expect(parseWorkspaceBackup(earlier).collections[0].items[0].originId).toBe('legacy:collection:favorites:0')

    const archived = result('Marlena', '00000000-0000-4000-8000-000000000001')
    const cyclic = nameOrigin(archived, archived.originId)
    const corrupted = createWorkspaceBackup(workspace([archived], { [cyclic.id]: cyclic }))
    expect(() => parseWorkspaceBackup(corrupted)).toThrow('The backup contains incomplete or invalid workspace data.')
  })
})
