import { useMemo, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import {
  BookOpen, ChevronDown, ChevronRight, Crosshair, ExternalLink, GitFork,
  Layers2, Network, Search, SlidersHorizontal, X,
} from 'lucide-react'
import { citationLabel, conceptById, concepts, implicationById, implications } from './catalog'
import type { Concept, ConceptKind, Implication } from './catalog'
import { visibleGraph } from './graph'
import type { Depth, Direction, Orientation } from './graph'
import { layoutGraph } from './layout'
import { GraphCanvas } from './GraphCanvas'
import type { Selection } from './GraphCanvas'

type ViewMode = 'all' | 'focus'

const kindOptions = ['primitive', 'assumption'] as const
const depthOptions = [1, 2, 3, Infinity] as const
const directionOptions: { value: Direction; label: string }[] = [
  { value: 'both', label: 'Incoming and outgoing' },
  { value: 'outgoing', label: 'Outgoing' },
  { value: 'incoming', label: 'Incoming' },
]

function matches(concept: Concept, search: string) {
  const searchable = [concept.name, ...(concept.aliases ?? [])].join(' ').toLowerCase()
  return search.toLowerCase().trim().split(/\s+/).every((word) => searchable.includes(word))
}

function KindMark({ kind }: { kind: ConceptKind }) {
  return <span aria-hidden="true" className={`kind-mark ${kind}`} />
}

function RelationList({ title, results, onOpen }: {
  title: 'Incoming' | 'Outgoing'
  results: Implication[]
  onOpen: (id: string) => void
}) {
  if (!results.length) return null

  return (
    <section className="relations">
      <h3>{title}</h3>
      <ul>
        {results.map((result) => (
          <li key={result.id}>
            <button type="button" className="relation" onClick={() => onOpen(result.id)}>
              <span>
                <span className="relation-name">
                  {title === 'Incoming'
                    ? result.premises.map((id) => conceptById.get(id)?.name).join(' + ')
                    : conceptById.get(result.conclusion)?.name}
                </span>
                <small>{citationLabel(result)}{result.premises.length > 1 ? ' · All premises required' : ''}</small>
              </span>
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function Atlas() {
  const [query, setQuery] = useState('')
  const [selection, setSelection] = useState<Selection | null>(null)
  const [focusId, setFocusId] = useState<string>()
  const [mode, setMode] = useState<ViewMode>('all')
  const [kinds, setKinds] = useState<ReadonlySet<ConceptKind>>(() => new Set(kindOptions))
  const [direction, setDirection] = useState<Direction>('both')
  const [depth, setDepth] = useState<Depth>(Infinity)
  const [orientation, setOrientation] = useState<Orientation>('LR')
  const [edgeLabels, setEdgeLabels] = useState(false)
  const viewMenu = useRef<HTMLDetailsElement>(null)
  const conceptSearch = useRef<HTMLInputElement>(null)
  const activeFocus = mode === 'focus' ? focusId : undefined

  const graph = useMemo(
    () => visibleGraph(concepts, implications, { kinds, focusId: activeFocus, direction, depth }),
    [kinds, activeFocus, direction, depth],
  )
  const layout = useMemo(() => layoutGraph(graph, orientation), [graph, orientation])
  const searchResults = useMemo(
    () => concepts.filter((concept) => kinds.has(concept.kind) && matches(concept, query)),
    [kinds, query],
  )
  const selectedConcept = selection?.type === 'concept' ? conceptById.get(selection.id) : undefined
  const selectedResult = selection?.type === 'result' ? implicationById.get(selection.id) : undefined
  const focusedConcept = focusId ? conceptById.get(focusId) : undefined

  function select(next: Selection) {
    setSelection(next)
    if (next.type === 'concept') {
      setFocusId(next.id)
      const { kind } = conceptById.get(next.id)!
      if (!kinds.has(kind)) setKinds(new Set([...kinds, kind]))
    }
  }

  function toggleKind(kind: ConceptKind) {
    const next = new Set(kinds)
    if (next.has(kind)) next.delete(kind)
    else next.add(kind)
    setKinds(next)

    if (focusedConcept && !next.has(focusedConcept.kind)) {
      setFocusId(undefined)
      setMode('all')
    }
    if (selectedConcept && !next.has(selectedConcept.kind)) setSelection(null)
    if (
      selectedResult &&
      [...selectedResult.premises, selectedResult.conclusion].some(
        (id) => !next.has(conceptById.get(id)!.kind),
      )
    ) setSelection(null)
  }

  function changeDirection(next: Direction) {
    setDirection(next)
    if (selection?.type === 'result') setSelection(null)
  }

  function changeDepth(next: Depth) {
    setDepth(next)
    if (selection?.type === 'result') setSelection(null)
  }

  function closeMenu(event: KeyboardEvent<HTMLDetailsElement>) {
    if (event.key === 'Escape' && viewMenu.current) {
      viewMenu.current.open = false
      viewMenu.current.querySelector('summary')?.focus()
    }
  }

  return (
    <div className="app">
      <a className="skip-link" href="#workspace">Skip to graph</a>
      <header className="site-header">
        <div className="header-inner">
          <div className="wordmark"><span className="brand-icon"><Network size={21} /></span>CryptoAtlas</div>
          <div className="header-context"><BookOpen size={16} aria-hidden="true" /> Cryptography reference</div>
        </div>
      </header>

      <main className="main" id="workspace">
        <div className="page-intro">
          <h1>Implication explorer</h1>
          <p>Trace what cryptographic assumptions and primitives imply, and find the papers behind each result.</p>
        </div>

        <div className="workspace">
          <aside className="panel explorer" aria-labelledby="explore-title">
            <div className="explorer-header">
              <h2 id="explore-title"><Layers2 size={18} aria-hidden="true" /> Concepts</h2>
              <div className="search-field">
                <Search size={16} aria-hidden="true" />
                <input
                  ref={conceptSearch}
                  type="search"
                  aria-label="Search concepts"
                  placeholder="Search name or acronym"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && searchResults[0]) select({ type: 'concept', id: searchResults[0].id })
                  }}
                />
                {query && (
                  <button type="button" className="icon-button" aria-label="Clear search" onClick={() => {
                    setQuery('')
                    conceptSearch.current?.focus()
                  }}><X size={15} /></button>
                )}
              </div>
            </div>
            <div className="index" aria-label="Concept results">
              {searchResults.length ? (
                <ul>
                  {searchResults.map((concept) => (
                    <li key={concept.id}>
                      <button
                        type="button"
                        className={`concept-row${selectedConcept?.id === concept.id ? ' active' : ''}`}
                        aria-pressed={selectedConcept?.id === concept.id}
                        onClick={() => select({ type: 'concept', id: concept.id })}
                      >
                        <KindMark kind={concept.kind} />
                        <span>
                          <span>{concept.name}</span>
                          {concept.aliases?.[0] && <small>{concept.aliases[0]}</small>}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : <p className="no-results">No matching concepts.</p>}
            </div>
          </aside>

          <section className="panel graph-panel" aria-labelledby="graph-title">
            <div className="graph-bar">
              <div className="graph-heading">
                <h2 id="graph-title"><Network size={18} aria-hidden="true" /> Implication graph</h2>
                <p aria-live="polite">
                  {graph.concepts.length} {graph.concepts.length === 1 ? 'concept' : 'concepts'}
                  <span aria-hidden="true"> · </span>
                  {graph.implications.length} {graph.implications.length === 1 ? 'result' : 'results'}
                </p>
              </div>

              <details className="view-menu" ref={viewMenu} onKeyDown={closeMenu}>
                <summary className="view-toggle"><SlidersHorizontal size={16} /> View <ChevronDown size={15} /></summary>
                <div className="view-popover">
                  <fieldset>
                    <legend>Scope</legend>
                    <div className="segmented">
                      <button type="button" aria-pressed={mode === 'all'} onClick={() => setMode('all')}>All graph</button>
                      <button type="button" aria-pressed={mode === 'focus'} disabled={!focusedConcept}
                        onClick={() => setMode('focus')}>Focus</button>
                    </div>
                    {!focusedConcept && <p className="view-hint">Select a concept to enable Focus.</p>}
                  </fieldset>
                  {mode === 'focus' && (
                    <fieldset>
                      <legend>Paths</legend>
                      <label className="select-field">Direction
                        <select value={direction} onChange={(event) => changeDirection(event.target.value as Direction)}>
                          {directionOptions.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                        </select>
                      </label>
                      <label className="select-field">Depth
                        <select value={depth} onChange={(event) => changeDepth(Number(event.target.value))}>
                          {depthOptions.map((option) => (
                            <option key={option} value={option}>
                              {option === Infinity ? 'All steps' : `${option} ${option === 1 ? 'step' : 'steps'}`}
                            </option>
                          ))}
                        </select>
                      </label>
                    </fieldset>
                  )}
                  <fieldset>
                    <legend>Show</legend>
                    {kindOptions.map((kind) => (
                      <label className="check-field" key={kind}>
                        <input type="checkbox" checked={kinds.has(kind)} onChange={() => toggleKind(kind)} />
                        {kind === 'primitive' ? 'Primitives' : 'Assumptions'}
                      </label>
                    ))}
                    <label className="check-field">
                      <input type="checkbox" checked={edgeLabels} onChange={(event) => setEdgeLabels(event.target.checked)} />
                      Citation labels
                    </label>
                  </fieldset>
                  <fieldset>
                    <legend>Layout</legend>
                    <div className="segmented">
                      <button type="button" aria-pressed={orientation === 'LR'} onClick={() => setOrientation('LR')}>Horizontal</button>
                      <button type="button" aria-pressed={orientation === 'TB'} onClick={() => setOrientation('TB')}>Vertical</button>
                    </div>
                  </fieldset>
                </div>
              </details>
            </div>

            {activeFocus && (
              <div className="focus-bar">
                <Crosshair size={16} aria-hidden="true" />
                <span>Focus on <strong>{focusedConcept?.name}</strong></span>
                <button type="button" onClick={() => setMode('all')}>Show all</button>
              </div>
            )}
            <GraphCanvas layout={layout} selection={selection} edgeLabels={edgeLabels} onSelect={select} />
            <div className="graph-legend" aria-label="Graph legend">
              <span><KindMark kind="primitive" /> Primitive</span>
              <span><KindMark kind="assumption" /> Assumption</span>
              <span><span className="and-mark" aria-hidden="true">AND</span> All premises required</span>
              {selection && <a className="details-jump" href="#details">View details</a>}
            </div>
          </section>

          <aside className="panel details-panel" id="details" aria-labelledby="details-title">
            <div className="panel-heading">
              <h2 id="details-title"><BookOpen size={18} aria-hidden="true" /> Details</h2>
              {selection && (
                <button type="button" className="icon-button" aria-label="Clear selection" onClick={() => setSelection(null)}>
                  <X size={18} />
                </button>
              )}
            </div>
            <div className="details-content">
              {selectedConcept && (
                <article>
                  <div className="detail-kind"><KindMark kind={selectedConcept.kind} /> {selectedConcept.kind}</div>
                  <h3 className="detail-title">{selectedConcept.name}</h3>
                  <p>{selectedConcept.description}</p>
                  <button className="focus-button" type="button" aria-pressed={mode === 'focus'}
                    onClick={() => setMode(mode === 'focus' ? 'all' : 'focus')}>
                    <Crosshair size={17} /> {mode === 'focus' ? 'Show all graph' : 'Focus on this concept'}
                  </button>
                  <RelationList title="Incoming"
                    results={implications.filter((result) => result.conclusion === selectedConcept.id)}
                    onOpen={(id) => select({ type: 'result', id })} />
                  <RelationList title="Outgoing"
                    results={implications.filter((result) => result.premises.includes(selectedConcept.id))}
                    onOpen={(id) => select({ type: 'result', id })} />
                </article>
              )}

              {selectedResult && (
                <article>
                  <div className="detail-kind"><GitFork size={15} /> Implication</div>
                  <h3 className="detail-title">{conceptById.get(selectedResult.conclusion)?.name}</h3>
                  <p>{selectedResult.statement}</p>
                  <section className="premises">
                    <h3>{selectedResult.premises.length === 1 ? 'Premise' : 'Required together'}</h3>
                    <ul>
                      {selectedResult.premises.map((id) => (
                        <li key={id}>
                          <button type="button" onClick={() => select({ type: 'concept', id })}>
                            {conceptById.get(id)?.name}<ChevronRight size={15} aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                  <section className="citation">
                    <div className="citation-heading">
                      <h3>Proof reference</h3>
                      <a href={selectedResult.paper.url} target="_blank" rel="noopener noreferrer">
                        Open paper <ExternalLink size={15} aria-hidden="true" />
                      </a>
                    </div>
                    <p className="paper-title">{selectedResult.paper.title}</p>
                    <p>{selectedResult.paper.authors.join(', ')} · {selectedResult.paper.year}</p>
                    <p>{selectedResult.paper.locator}</p>
                  </section>
                </article>
              )}

              {!selection && (
                <div className="details-empty">
                  <span className="reading-icon"><GitFork size={23} aria-hidden="true" /></span>
                  <h3>Reading the graph</h3>
                  <p>Select a concept to see what it implies or which premises imply it.</p>
                  <p>Select an arrow to read the result and open its proof reference.</p>
                </div>
              )}
            </div>
          </aside>
        </div>
      </main>
    </div>
  )
}
