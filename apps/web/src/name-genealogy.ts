import type { Result } from '../../../packages/core/index.ts'

export type StudioResult = Result & { originId?: string; trainingLists?: string[] }
export type NameOrigin = Pick<StudioResult, 'name' | 'method' | 'sources' | 'trainingLists'> & { id: string; parentId?: string }
export type NameGenealogy = Record<string, NameOrigin>

export function hasNameOriginId(value: unknown): value is string {
  return typeof value === 'string'
    && (/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/u.test(value) || /^legacy:(?:collection|history):/u.test(value))
}

export function nameOrigin(result: StudioResult, parentId?: string): NameOrigin {
  return { id: result.originId ?? crypto.randomUUID(), name: result.name, method: result.method,
    sources: result.sources, trainingLists: result.trainingLists, parentId }
}

export function archivedOrigins(items: StudioResult[], kind: 'collection' | 'history', id: string) {
  return items.some(item => !item.originId)
    ? items.map((item, index) => item.originId ? item : { ...item, originId: `legacy:${kind}:${id}:${index}` })
    : items
}

export function trackVariations(genealogy: NameGenealogy, parent: NameOrigin, children: StudioResult[]): NameGenealogy {
  return {
    ...genealogy,
    [parent.id]: genealogy[parent.id] ?? parent,
    ...Object.fromEntries(children.map(item => {
      const child = nameOrigin(item, parent.id)
      return [child.id, child]
    })),
  }
}

export function savedAncestry(genealogy: NameGenealogy, items: StudioResult[]): NameGenealogy {
  const saved = new Map<string, NameOrigin>()
  for (const item of items) {
    for (let id = item.originId; id && !saved.has(id);) {
      const node: NameOrigin | undefined = genealogy[id]
      if (!node) break
      saved.set(id, node)
      id = node.parentId
    }
  }
  return Object.fromEntries(saved)
}
