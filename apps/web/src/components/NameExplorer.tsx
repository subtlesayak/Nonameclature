import { useState } from 'react'
import { engineNames } from '../../../../packages/core/index.ts'
import { normalize } from '../../../../packages/core/text.ts'
import { nameOrigin, type NameOrigin, type StudioResult } from '../name-genealogy.ts'
import { useStudio } from '../store.ts'
import { RelationshipGraph, type GraphNode } from './RelationshipGraph.tsx'
import { SemanticExplorer } from './SemanticExplorer.tsx'

export type ExplorationView = 'semantic' | 'genealogy'

export function NameExplorer({ item, initialView, back }: { item: StudioResult; initialView: ExplorationView; back: () => void }) {
  const genealogy = useStudio(state => state.genealogy)
  const history = useStudio(state => state.history)
  const collections = useStudio(state => state.collections)
  const [root] = useState(() => nameOrigin(item))
  const [view, setView] = useState(initialView)
  const [focused, setFocused] = useState(root.id)
  const [term, setTerm] = useState(root.name)
  const current = genealogy?.[focused] ?? root
  const childNodes = genealogy ? Object.values(genealogy).filter(node => node.parentId === current.id) : []
  const parent = current.parentId ? genealogy?.[current.parentId] : undefined
  const onCurrentName = normalize(term) === normalize(current.name)

  const evidence = current.id === root.id ? item
    : collections.flatMap(collection => collection.items).find(candidate => candidate.originId === current.id)
      ?? history.flatMap(entry => entry.results).find(candidate => candidate.originId === current.id)
      ?? current

  function openWord(word: string) {
    setTerm(word)
    setView('semantic')
  }
  const linkedName = (node: NameOrigin, relation: string): GraphNode => ({
    key: node.id, title: node.name, relation, evidence: engineNames[node.method], follow: () => setFocused(node.id),
  })
  return <div className="dialog-content stack name-explorer">
    <div className="button-row">
      <button type="button" className="button secondary" aria-pressed={view === 'semantic'}
        onClick={() => openWord(current.name)}>Semantic Explorer</button>
      <button type="button" className="button secondary" aria-pressed={view === 'genealogy'}
        onClick={() => setView('genealogy')}>Name Genealogy</button>
      <button type="button" className="button quiet" onClick={back}>Back to name details</button>
    </div>
    {view === 'semantic' ? <SemanticExplorer term={term} origin={onCurrentName ? evidence : undefined} follow={setTerm} />
      : <>
        <RelationshipGraph anchor={current.name} focusKey={current.id} context={engineNames[current.method]}
          branches={[
            { label: 'Parent', nodes: parent ? [linkedName(parent, 'Direct parent')] : [] },
            { label: 'Variations', nodes: childNodes.map(node => linkedName(node, 'Direct variation')) },
            { label: 'Source words', nodes: [...new Set(current.sources)].map(word => ({
              key: word, title: word, relation: 'Used in generation', follow: () => openWord(word),
            })) },
            { label: 'Training lists', nodes: [...new Set(current.trainingLists ?? [])].map(title => ({ key: title, title })) },
          ]} />
        {!parent && !childNodes.length && <p>Use Generate variations in the name’s details to start a genealogy.</p>}
      </>}
  </div>
}
