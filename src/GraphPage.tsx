import { useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import {
  ArrowDown, ArrowRight, ChevronDown, ChevronRight, Crosshair, ExternalLink,
  GitFork, Search, SlidersHorizontal, X,
} from 'lucide-react'
import {
  citationLabel, conceptById, concepts, implicationById, implications, isMachineChecked, isRandomOracle,
} from './catalog'
import type { Concept, ConceptKind, Implication, Mechanization } from './catalog'
import { visibleGraph } from './graph'
import type { Depth, Direction, GraphView, Orientation } from './graph'
import { layoutGraph } from './layout'
import { GraphCanvas } from './GraphCanvas'
import { InPageLink } from './InPageLink'
import { SealIcon } from './Seal'
import { SiteHeader } from './SiteHeader'
import type { Selection } from './GraphCanvas'

type ViewMode = 'all' | 'focus'
type GraphLayout = Awaited<ReturnType<typeof layoutGraph>>

const emptyLayout: GraphLayout = { nodes: [], edges: [] }

/** Lays out the graph asynchronously and keeps the previous layout on screen until the next one is ready. */
function useGraphLayout(graph: GraphView, orientation: Orientation, edgeLabels: boolean) {
  const [state, setState] = useState({ layout: emptyLayout, pending: true })
  useEffect(() => {
    let current = true
    setState((previous) => previous.pending ? previous : { ...previous, pending: true })
    layoutGraph(graph, orientation, edgeLabels).then(
      (layout) => {
        if (current) setState({ layout, pending: false })
      },
      (error: unknown) => {
        console.error('Graph layout failed', error)
        if (current) setState((previous) => ({ ...previous, pending: false }))
      },
    )
    return () => {
      current = false
    }
  }, [graph, orientation, edgeLabels])
  return state
}

const kindOptions = ['primitive', 'assumption'] as const
const depthOptions = [1, 2, 3, Infinity] as const
const directionOptions: { value: Direction; label: string }[] = [
  { value: 'both', label: 'Incoming and outgoing' },
  { value: 'outgoing', label: 'Outgoing' },
  { value: 'incoming', label: 'Incoming' },
]

/** Folds case, diacritics and dash variants, so `diffie-hellman` finds "Diffie–Hellman". */
function normalize(text: string) {
  return text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/[\u2010-\u2015\u2212]/g, '-')
}

function matches(concept: Concept, search: string) {
  const searchable = normalize([concept.name, ...(concept.aliases ?? [])].join(' '))
  return normalize(search).trim().split(/\s+/).every((word) => searchable.includes(word))
}

function KindMark({ kind }: { kind: ConceptKind }) {
  return <span aria-hidden="true" className={`kind-mark ${kind}`} />
}

function RomMark() {
  return <span className="rom-mark">ROM</span>
}

function MechanizationReference({ mechanization }: { mechanization: Mechanization }) {
  const { tool, paper, artifact, scope } = mechanization
  return (
    <section className="citation mechanization">
      <h4><SealIcon /> Machine-checked proof</h4>
      <p className="paper-tool">Verified in {tool}</p>
      <p className="paper-title">{paper.title}</p>
      <p>{paper.authors.join(', ')} · {paper.year}</p>
      <p className="paper-locator">{paper.locator}</p>
      {scope && <p className="paper-scope">{scope}</p>}
      <div className="citation-links">
        <a href={paper.url} target="_blank" rel="noopener noreferrer">
          Open paper <ExternalLink size={16} aria-hidden="true" />
        </a>
        {artifact && (
          <a href={artifact} target="_blank" rel="noopener noreferrer">
            View formal proof <ExternalLink size={16} aria-hidden="true" />
          </a>
        )}
      </div>
    </section>
  )
}

function Count({ count, noun }: { count: number; noun: string }) {
  return <span><strong>{count}</strong> {noun}{count === 1 ? '' : 's'}</span>
}

function RelationList({ title, results, onOpen }: {
  title: 'Incoming' | 'Outgoing'
  results: Implication[]
  onOpen: (id: string) => void
}) {
  if (!results.length) return null

  return (
    <section className="relations">
      <h4>{title}</h4>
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
                <small>
                  {citationLabel(result)}
                  {result.premises.length > 1 ? ' · All premises required' : ''}
                  {isRandomOracle(result) ? ' · Random oracle model' : ''}
                  {isMachineChecked(result) ? ' · Machine-checked' : ''}
                </small>
              </span>
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function GraphPage() {
  const [query, setQuery] = useState('')
  const [indexOpen, setIndexOpen] = useState(false)
  const [selection, setSelection] = useState<Selection | null>(null)
  const [focusId, setFocusId] = useState<string>()
  const [mode, setMode] = useState<ViewMode>('all')
  const [kinds, setKinds] = useState<ReadonlySet<ConceptKind>>(() => new Set(kindOptions))
  const [direction, setDirection] = useState<Direction>('both')
  const [depth, setDepth] = useState<Depth>(Infinity)
  const [randomOracle, setRandomOracle] = useState(true)
  const [orientation, setOrientation] = useState<Orientation>(
    () => window.matchMedia('(max-width: 700px)').matches ? 'TB' : 'LR',
  )
  const [edgeLabels, setEdgeLabels] = useState(false)
  const viewMenu = useRef<HTMLDetailsElement>(null)
  const conceptSearch = useRef<HTMLInputElement>(null)
  const browseButton = useRef<HTMLButtonElement>(null)
  const detailsHeading = useRef<HTMLHeadingElement>(null)
  const detailTitle = useRef<HTMLHeadingElement>(null)
  const detailsContent = useRef<HTMLDivElement>(null)
  const focusDetails = useRef(false)
  const activeFocus = mode === 'focus' ? focusId : undefined

  const graph = useMemo(
    () => visibleGraph(concepts, implications, { kinds, focusId: activeFocus, direction, depth, randomOracle }),
    [kinds, activeFocus, direction, depth, randomOracle],
  )
  const { layout, pending: layoutPending } = useGraphLayout(graph, orientation, edgeLabels)
  const searchResults = useMemo(
    () => concepts.filter((concept) => kinds.has(concept.kind) && matches(concept, query)),
    [kinds, query],
  )
  const selectedConcept = selection?.type === 'concept' ? conceptById.get(selection.id) : undefined
  const selectedResult = selection?.type === 'result' ? implicationById.get(selection.id) : undefined
  const focusedConcept = focusId ? conceptById.get(focusId) : undefined
  useEffect(() => {
    if (detailsContent.current) detailsContent.current.scrollTop = 0
    if (focusDetails.current) {
      detailTitle.current?.focus()
      focusDetails.current = false
    }
  }, [selection])

  useEffect(() => {
    function dismissDisplay(event: PointerEvent) {
      const menu = viewMenu.current
      if (menu?.open && event.target instanceof Node && !menu.contains(event.target)) menu.open = false
    }
    document.addEventListener('pointerdown', dismissDisplay)
    return () => document.removeEventListener('pointerdown', dismissDisplay)
  }, [])

  useEffect(() => {
    const previous = document.title
    document.title = 'Graph · ImpliCrypt'
    return () => { document.title = previous }
  }, [])

  // A selection that leaves the visible graph closes, so the details always describe something on the canvas.
  useEffect(() => {
    if (!selection) return
    const visible = selection.type === 'result'
      ? graph.implications.some(({ id }) => id === selection.id)
      : graph.concepts.some(({ id }) => id === selection.id)
    if (!visible) setSelection(null)
  }, [graph, selection])

  /** Selects a concept or result and adjusts the display settings so the graph shows it. */
  function select(next: Selection, moveFocusToDetails = false) {
    focusDetails.current = moveFocusToDetails
    setSelection(next)
    if (next.type === 'concept') {
      setFocusId(next.id)
      const { kind } = conceptById.get(next.id)!
      if (!kinds.has(kind)) setKinds(new Set([...kinds, kind]))
      return
    }

    const result = implicationById.get(next.id)!
    const nextKinds = new Set(kinds)
    for (const id of [...result.premises, result.conclusion]) nextKinds.add(conceptById.get(id)!.kind)
    if (nextKinds.size !== kinds.size) setKinds(nextKinds)
    const nextRandomOracle = randomOracle || isRandomOracle(result)
    if (nextRandomOracle !== randomOracle) setRandomOracle(nextRandomOracle)

    if (activeFocus) {
      const shows = (nextDirection: Direction) => visibleGraph(concepts, implications, {
        kinds: nextKinds, focusId: activeFocus, direction: nextDirection, depth, randomOracle: nextRandomOracle,
      }).implications.some(({ id }) => id === result.id)
      if (!shows(direction)) {
        if (shows('both')) setDirection('both')
        else setMode('all')
      }
    }
  }

  function selectFromIndex(id: string) {
    if (browseButton.current?.getClientRects().length && document.activeElement !== conceptSearch.current) {
      browseButton.current.focus()
    }
    setIndexOpen(false)
    select({ type: 'concept', id })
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
  }

  function closeMenu(event: KeyboardEvent<HTMLDetailsElement>) {
    if (event.key === 'Escape' && viewMenu.current) {
      event.stopPropagation()
      viewMenu.current.open = false
      viewMenu.current.querySelector('summary')?.focus()
    }
  }

  return (
    <div className="app">
      <InPageLink className="skip-link" target="graph-canvas">Skip to graph</InPageLink>
      <SiteHeader current="graph" />

      <main className="main" id="workspace">
        <h1 className="sr-only">Implication explorer</h1>

        <div className="workspace">
          <aside className="explorer" aria-labelledby="explore-title">
            <div className="explorer-header">
              <div className="explorer-heading">
                <h2 id="explore-title">Concept index</h2>
                <span className="index-count" aria-live="polite">
                  {searchResults.length}<span className="sr-only"> matching concepts</span>
                </span>
              </div>
              <div className="search-field">
                <Search size={16} aria-hidden="true" />
                <input
                  ref={conceptSearch}
                  type="search"
                  aria-label="Search concepts"
                  placeholder="Search concepts"
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value)
                    setIndexOpen(true)
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && searchResults[0]) selectFromIndex(searchResults[0].id)
                  }}
                />
                {query && (
                  <button type="button" className="icon-button" aria-label="Clear search" onClick={() => {
                    setQuery('')
                    setIndexOpen(true)
                    conceptSearch.current?.focus()
                  }}><X size={16} aria-hidden="true" /></button>
                )}
              </div>
              <button
                type="button"
                className="browse-button"
                ref={browseButton}
                aria-controls="concept-results"
                aria-expanded={indexOpen}
                aria-label={`Concept index (${searchResults.length})`}
                onClick={() => setIndexOpen(!indexOpen)}
              >
                Index <ChevronDown size={16} aria-hidden="true" />
              </button>
            </div>
            <div className="index" id="concept-results" data-expanded={indexOpen}>
              {searchResults.length ? (
                <ul>
                  {searchResults.map((concept) => (
                    <li key={concept.id}>
                      <button
                        type="button"
                        className={`concept-row${selectedConcept?.id === concept.id ? ' active' : ''}`}
                        aria-pressed={selectedConcept?.id === concept.id}
                        onClick={() => selectFromIndex(concept.id)}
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
              ) : (
                <p className="no-results" role="status">
                  {kinds.size ? 'No matching concepts. Try another name or acronym.' : 'Enable a concept type in Display.'}
                </p>
              )}
            </div>
          </aside>

          <section className="graph-panel" aria-label="Implication graph">
            <div className="graph-bar">
              <div className="scope-controls" role="group" aria-label="Graph scope">
                <button type="button" aria-pressed={mode === 'all'} onClick={() => setMode('all')}>Full graph</button>
                <button type="button" aria-pressed={mode === 'focus'} disabled={!focusedConcept}
                  title={focusedConcept ? undefined : 'Select a concept to enable Focus'}
                  onClick={() => setMode('focus')}><Crosshair size={16} aria-hidden="true" /> Focus</button>
              </div>

              <details className="view-menu" ref={viewMenu} onKeyDown={closeMenu}>
                <summary className="view-toggle"><SlidersHorizontal size={16} aria-hidden="true" /> Display <ChevronDown size={16} aria-hidden="true" /></summary>
                <div className="view-popover">
                  <fieldset>
                    <legend>Show</legend>
                    {kindOptions.map((kind) => (
                      <label className="check-field" key={kind}>
                        <input type="checkbox" checked={kinds.has(kind)} onChange={() => toggleKind(kind)} />
                        {kind === 'primitive' ? 'Primitives' : 'Assumptions'}
                      </label>
                    ))}
                    <label className="check-field">
                      <input type="checkbox" checked={randomOracle}
                        onChange={(event) => setRandomOracle(event.target.checked)} />
                      Random oracle results
                    </label>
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
                <span className="focus-label"><Crosshair size={16} aria-hidden="true" /> {focusedConcept?.name}</span>
                <div className="path-controls">
                  <label>
                    <span className="sr-only">Direction</span>
                    <select value={direction} onChange={(event) => setDirection(event.target.value as Direction)}>
                      {directionOptions.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  </label>
                  <label>
                    <span className="sr-only">Depth</span>
                    <select value={depth} onChange={(event) => setDepth(Number(event.target.value) as Depth)}>
                      {depthOptions.map((option) => (
                        <option key={option} value={option}>
                          {option === Infinity ? 'All steps' : `${option} ${option === 1 ? 'step' : 'steps'}`}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>
            )}
            <GraphCanvas layout={layout} pending={layoutPending} selection={selection} edgeLabels={edgeLabels}
              onSelect={select}>
              <div className="graph-counts" role="status">
                <Count count={graph.concepts.length} noun="concept" />
                <Count count={graph.implications.length} noun="result" />
              </div>
              {selection && (
                <InPageLink className="details-jump" target="details-title">View details <ArrowDown size={16} aria-hidden="true" /></InPageLink>
              )}
            </GraphCanvas>
            <div className="graph-legend" role="group" aria-label="Graph legend">
              <span><KindMark kind="primitive" /> Primitive</span>
              <span><KindMark kind="assumption" /> Assumption</span>
              <span><span className="and-mark">AND</span> All premises required</span>
              <span><RomMark /> Random oracle model</span>
              <span><SealIcon /> Machine-checked proof</span>
            </div>
          </section>

          <aside className="details-panel" id="details" aria-labelledby="details-title">
            <div className="panel-heading">
              <h2 id="details-title" ref={detailsHeading} tabIndex={-1}>Details</h2>
              {selection && (
                <button type="button" className="icon-button" aria-label="Clear selection" onClick={() => {
                  setSelection(null)
                  detailsHeading.current?.focus({ preventScroll: true })
                }}>
                  <X size={16} aria-hidden="true" />
                </button>
              )}
            </div>
            <div className="details-content" ref={detailsContent}>
              {selectedConcept && (
                <article>
                  <div className="detail-kind"><KindMark kind={selectedConcept.kind} /> {selectedConcept.kind === 'primitive' ? 'Primitive' : 'Assumption'}</div>
                  <h3 className="detail-title" ref={detailTitle} tabIndex={-1}>{selectedConcept.name}</h3>
                  <p>{selectedConcept.description}</p>
                  <button className="focus-button" type="button" aria-pressed={mode === 'focus'}
                    onClick={() => setMode(mode === 'focus' ? 'all' : 'focus')}>
                    <Crosshair size={16} aria-hidden="true" /> {mode === 'focus' ? 'Show full graph' : 'Focus on this concept'}
                  </button>
                  <RelationList title="Incoming"
                    results={implications.filter((result) => result.conclusion === selectedConcept.id)}
                    onOpen={(id) => select({ type: 'result', id }, true)} />
                  <RelationList title="Outgoing"
                    results={implications.filter((result) => result.premises.includes(selectedConcept.id))}
                    onOpen={(id) => select({ type: 'result', id }, true)} />
                </article>
              )}

              {selectedResult && (
                <article>
                  <div className="detail-kind"><GitFork size={16} aria-hidden="true" /> Implication</div>
                  <h3 className="detail-title" ref={detailTitle} tabIndex={-1}>{conceptById.get(selectedResult.conclusion)?.name}</h3>
                  {isRandomOracle(selectedResult) && (
                    <div className="model-note">
                      <RomMark />
                      <p><strong>Random oracle model.</strong> The proof treats a hash function as a truly random
                        function, so it is a heuristic argument for any concrete hash.</p>
                    </div>
                  )}
                  <p>{selectedResult.statement}</p>
                  <section className="premises">
                    <h4>{selectedResult.premises.length === 1 ? 'Premise' : 'Required together'}</h4>
                    <ul>
                      {selectedResult.premises.map((id) => (
                        <li key={id}>
                          <button type="button" onClick={() => select({ type: 'concept', id }, true)}>
                            {conceptById.get(id)?.name}<ChevronRight size={16} aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                  <section className="citation">
                    <h4>Proof reference</h4>
                    <p className="paper-title">{selectedResult.paper.title}</p>
                    <p>{selectedResult.paper.authors.join(', ')} · {selectedResult.paper.year}</p>
                    <p className="paper-locator">{selectedResult.paper.locator}</p>
                    <a href={selectedResult.paper.url} target="_blank" rel="noopener noreferrer">
                      Open paper <ExternalLink size={16} aria-hidden="true" />
                    </a>
                  </section>
                  {selectedResult.mechanization && (
                    <MechanizationReference mechanization={selectedResult.mechanization} />
                  )}
                </article>
              )}

              {!selection && (
                <div className="details-empty">
                  <h3>Reading the graph</h3>
                  <ul>
                    <li><span className="reading-mark"><KindMark kind="primitive" /></span><span><strong>Select a concept</strong> to see what it implies and what implies it.</span></li>
                    <li><ArrowRight size={16} aria-hidden="true" /><span><strong>Select an arrow</strong> to read the result and find its proof.</span></li>
                  </ul>
                </div>
              )}
            </div>
          </aside>
        </div>
      </main>
    </div>
  )
}
