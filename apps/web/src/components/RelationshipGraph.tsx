import { useEffect, useId, useRef, type ReactNode } from 'react'

export type GraphNode = {
  key: string
  title: string
  language?: string
  relation?: string
  evidence?: ReactNode
  source?: { title: string; url?: string }
  follow?: () => void
}
export type GraphBranch = { label: string; nodes: GraphNode[] }

function RelationshipNode({ title, relation, evidence, source, follow, language }: Omit<GraphNode, 'key'>) {
  const relationId = useId()
  const label = <bdi lang={language}>{title}</bdi>
  return <li className="graph-node">
    {relation && <div id={relationId} className="graph-relation">{relation}</div>}
    {follow ? <button className="button secondary" type="button" onClick={follow} aria-describedby={relation ? relationId : undefined}>
      {label}
    </button> : <strong>{label}</strong>}
    {evidence && <p>{evidence}</p>}
    {source && <small>{source.url
      ? <a href={source.url} target="_blank" rel="noreferrer">{source.title}</a> : source.title}</small>}
  </li>
}

export function RelationshipGraph({ anchor, context, focusKey, branches, empty }: {
  anchor: string; context?: string; focusKey: string; branches: GraphBranch[]; empty?: string
}) {
  const id = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    const frame = requestAnimationFrame(() => heading.current?.focus())
    return () => cancelAnimationFrame(frame)
  }, [focusKey])
  const visible = branches.filter(branch => branch.nodes.length)
  return <section className="relationship-graph" aria-labelledby={id}>
    <div className="graph-anchor">
      <h3 id={id} tabIndex={-1} ref={heading}><bdi>{anchor}</bdi></h3>
      {context && <p>{context}</p>}
    </div>
    {visible.length > 0 ? <ul className="graph-branches" role="list">
      {visible.map(branch => <li className="graph-branch" key={branch.label}>
        <h4>{branch.label}</h4>
        <ul className="graph-nodes" role="list">{branch.nodes.map(({ key, ...node }) => <RelationshipNode key={key} {...node} />)}</ul>
      </li>)}
    </ul> : empty && <p>{empty}</p>}
  </section>
}
