import { resultMethodName, type Result } from '../../../../packages/core/index.ts'
import { Dialog } from './Dialog.tsx'
import { scoreLabels } from './scoreLabels.ts'

export function Comparison({ items, close }: { items: Result[]; close: () => void }) {
  return <Dialog title="Compare saved names" close={close}>
    <div className="dialog-content">
      <div className="comparison-scroll" tabIndex={0} role="region" aria-label="Name comparison">
        <table className="comparison-table">
          <caption>Heuristic scores out of 100</caption>
          <thead><tr><th scope="col">Measure</th>
            {items.map(item => <th scope="col" key={item.name}><bdi>{item.name}</bdi></th>)}
          </tr></thead>
          <tbody>
            <tr><th scope="row">Overall</th>{items.map(item => <td key={item.name}>{item.score}</td>)}</tr>
            {scoreLabels.map(([key, label]) => <tr key={key}><th scope="row">{label}</th>
              {items.map(item => <td key={item.name}>{item.scores[key] ?? 'Not assessed'}</td>)}
            </tr>)}
            <tr><th scope="row">Method</th>{items.map(item => <td key={item.name}>{resultMethodName(item)}</td>)}</tr>
          </tbody>
        </table>
      </div>
    </div>
  </Dialog>
}
