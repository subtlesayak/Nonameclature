import { ArrowUpRight, Bookmark, Check, ChevronDown, Download, Grid2X2, List, Shuffle } from 'lucide-react'
import { engineNames, type Result } from '../../../../packages/core/index.ts'
import { inCollection, type Collection } from '../store.ts'
import { exportNames, exportResults } from '../sharing.ts'

function closeMenu(target: HTMLElement) {
  const menu = target.closest('details')
  if (!menu) return
  menu.open = false
  menu.querySelector('summary')?.focus()
}

export function NameCard({ item, favorite, toggle, open }: {
  item: Result; favorite: boolean; toggle: () => void; open: () => void
}) {
  return <article className="name-card">
    <div className="name-card-top">
      <span className={'method method-' + item.method}>{engineNames[item.method]}</span>
      <button type="button" className={'icon-button bookmark' + (favorite ? ' saved' : '')} onClick={toggle}
        aria-label={'Favorite ' + item.name} aria-pressed={favorite}><Bookmark size={18} fill={favorite ? 'currentColor' : 'none'} /></button>
    </div>
    <h3><bdi>{item.name}</bdi></h3>
    <p dir="auto">{item.explanation}</p>
    <div className="name-card-bottom">
      <span className="score"><span aria-hidden="true" /> {item.score}<span className="sr-only"> out of 100 heuristic score</span></span>
      <button type="button" className="icon-button quiet detail-button" aria-label={'View details for ' + item.name} onClick={open}><ArrowUpRight size={18} /></button>
    </div>
  </article>
}

export function ExportMenu({ results, exportWorkspace, share, shareNames }: {
  results: Result[]; exportWorkspace?: () => void; share?: () => void; shareNames?: () => void
}) {
  return <details className="menu" onKeyDown={event => {
    if (event.key === 'Escape' && event.currentTarget.open) {
      event.preventDefault()
      closeMenu(event.currentTarget)
    }
  }}>
    <summary className="button secondary"><Download size={16} aria-hidden="true" /> Export <ChevronDown size={14} aria-hidden="true" /></summary>
    <div className="menu-popup">
      {(['txt', 'csv', 'json'] as const).map(kind => <button type="button" key={kind} disabled={!results.length}
        onClick={event => { exportResults(kind, results); closeMenu(event.currentTarget) }}>
        Download {kind.toUpperCase()}
      </button>)}
      {exportWorkspace && <button type="button" onClick={event => {
        closeMenu(event.currentTarget)
        exportWorkspace()
      }}>Export results and settings</button>}
      {share && <button type="button" onClick={event => {
        closeMenu(event.currentTarget)
        share()
      }}>Share configuration</button>}
      {shareNames && <button type="button" disabled={!results.length} onClick={event => {
        closeMenu(event.currentTarget)
        shareNames()
      }}>Share results</button>}
    </div>
  </details>
}

export function Results({ items, favorite, onToggle, onOpen, busy, error, runs, view, setView, exportWorkspace, share, shareNames }: {
  items: Result[]; favorite: Collection | undefined; onToggle: (item: Result) => void; onOpen: (item: Result) => void
  busy: boolean; error: string; runs: number; view: 'grid' | 'list'; setView: (view: 'grid' | 'list') => void
  exportWorkspace: () => void; share: () => void; shareNames: () => void
}) {
  return <section className="results" aria-labelledby="results-title" aria-busy={busy}>
    <header className="section-top results-header">
      <div>
        <h2 id="results-title">Suggested names</h2>
        <p>{busy ? 'Generating names…' : items.length ? `${items.length} names · heuristic ranking` : runs ? '0 names' : 'Names will appear here.'}</p>
      </div>
      <div className="result-actions">
        <div className="segmented" aria-label="Result layout" role="group">
          <button className="icon-button" type="button" aria-label="Grid view" aria-pressed={view === 'grid'} onClick={() => setView('grid')}><Grid2X2 size={17} /></button>
          <button className="icon-button" type="button" aria-label="List view" aria-pressed={view === 'list'} onClick={() => setView('list')}><List size={19} /></button>
        </div>
        <ExportMenu results={items} exportWorkspace={exportWorkspace} share={share} shareNames={shareNames} />
      </div>
    </header>
    {error && <p className="error" role="alert">{error}</p>}
    {!items.length && <div className="empty">
      <span className="empty-icon"><Shuffle size={23} aria-hidden="true" /></span>
      <h3>{busy ? 'Finding possibilities' : runs ? 'No names matched' : 'Ready when you are'}</h3>
      <p>{runs && !busy ? 'Relax a filter, change the method, or add a few inspiration words.' : 'Set a brief and generate a batch to start exploring.'}</p>
    </div>}
    <div className={view === 'grid' ? 'name-grid' : 'name-list'}>
      {items.map(item => <NameCard key={item.name} item={item} favorite={inCollection(favorite, item)} toggle={() => onToggle(item)} open={() => onOpen(item)} />)}
    </div>
  </section>
}

export function SharedNames({ names }: { names: readonly string[] }) {
  return <section className="panel large-panel" aria-labelledby="shared-names-title">
    <header className="section-top">
      <div><h2 id="shared-names-title">Shared names</h2><p>{names.length} {names.length === 1 ? 'name' : 'names'}</p></div>
      <button type="button" className="button secondary" onClick={() => exportNames(names)}><Download size={16} aria-hidden="true" /> Download TXT</button>
    </header>
    <ul className="shared-names" aria-label="Shared name list">
      {names.map(name => <li key={name}><bdi>{name}</bdi></li>)}
    </ul>
  </section>
}

export function Saved({ collections, current, setCurrent, create, open, toggleFavorite }: {
  collections: Collection[]; current: Collection; setCurrent: (id: string) => void; create: () => void
  open: (item: Result) => void; toggleFavorite: (item: Result) => void
}) {
  const favorite = collections[0]
  return <div className="saved-layout">
    <aside className="panel collections" aria-labelledby="collections-title">
      <h2 id="collections-title">Collections</h2>
      <div className="collection-list">
        {collections.map(collection => <button type="button" key={collection.id} className="button"
          aria-pressed={current.id === collection.id} onClick={() => setCurrent(collection.id)}>
          <span dir="auto">{collection.name}</span> <span>{collection.items.length}</span>
        </button>)}
      </div>
      <button type="button" className="button secondary" onClick={create}>New collection</button>
    </aside>
    <section className="results" aria-labelledby="saved-title">
      <div className="section-top results-header"><div><h2 id="saved-title" dir="auto">{current.name}</h2><p>{current.items.length} saved</p></div>
        <ExportMenu results={current.items} />
      </div>
      {current.items.length ? <div className="name-grid">
        {current.items.map(item => <NameCard key={item.name} item={item} favorite={inCollection(favorite, item)}
          toggle={() => toggleFavorite(item)} open={() => open(item)} />)}
      </div> : <div className="empty"><span className="empty-icon"><Check size={23} aria-hidden="true" /></span>
        <h3>No saved names yet</h3><p>Save a favorite from the studio or add a name to this collection from its details.</p>
      </div>}
    </section>
  </div>
}
