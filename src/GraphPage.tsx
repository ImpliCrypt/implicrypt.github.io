import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import {
  ArrowDown, ArrowRight, Atom, ChevronDown, ChevronRight, Copy, Crosshair, FilePlus2, GitFork, PencilLine, Search,
  SlidersHorizontal, X,
} from 'lucide-react'
import { Link } from 'react-router'
import {
  citationLabel, conceptById, conceptKinds, conceptName, concepts, implicationById, implications, isMachineChecked,
  isQuantumBroken, isRandomOracle, isSeparation, kindLabel, reductionLabel, separationById, separations,
} from './catalog'
import type { Concept, ConceptKind, Paper, ReductionClass, Result } from './catalog'
import { KindMark } from './ConceptCard'
import { ExternalAnchor } from './ExternalAnchor'
import { conceptVisible, visibleGraph } from './graph'
import type { Depth, Direction, GraphView, Orientation } from './graph'
import { layoutGraph } from './layout'
import type { Layout } from './layout'
import { GraphCanvas } from './GraphCanvas'
import { InPageLink } from './InPageLink'
import { closeMenuOnEscape } from './menu'
import { SealIcon } from './Seal'
import { SiteHeader } from './SiteHeader'
import { StrikeIcon } from './Strike'
import type { Selection } from './GraphCanvas'
import { shareUrl, useViewState } from './viewState'
import { resultBibtex } from './bibtex'
import { CopyButton, ExportMenu } from './ExportMenu'
import type { ViewState } from './viewState'

const emptyLayout: Layout = { nodes: [], edges: [] }

/** Lays out the graph asynchronously and keeps the previous layout on screen until the next one is ready. */
function useGraphLayout(graph: GraphView, orientation: Orientation, edgeLabels: boolean) {
  const [completed, setCompleted] = useState<{
    graph: GraphView; orientation: Orientation; edgeLabels: boolean; layout: Layout | null
  }>()
  useEffect(() => {
    let current = true
    layoutGraph(graph, orientation, edgeLabels).then(
      (layout) => {
        if (current) setCompleted({ graph, orientation, edgeLabels, layout })
      },
      (error: unknown) => {
        console.error('Graph layout failed', error)
        if (current) setCompleted({ graph, orientation, edgeLabels, layout: null })
      },
    )
    return () => {
      current = false
    }
  }, [graph, orientation, edgeLabels])
  const layout = completed?.layout ?? emptyLayout
  if (completed?.graph !== graph || completed.orientation !== orientation || completed.edgeLabels !== edgeLabels) {
    return { layout, status: 'pending' } as const
  }
  return { layout, status: completed.layout ? 'ready' : 'error' } as const
}

const narrowViewport = '(max-width: 700px)'

function subscribeToViewport(update: () => void) {
  const media = window.matchMedia(narrowViewport)
  media.addEventListener('change', update)
  return () => media.removeEventListener('change', update)
}

function viewportOrientation(): Orientation {
  return window.matchMedia(narrowViewport).matches ? 'TB' : 'LR'
}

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

function RomMark() {
  return <span className="rom-mark">ROM</span>
}

/** States whether a quantum computer breaks an assumption. Primitives carry no status and show nothing. */
function QuantumNote({ concept }: { concept: Concept }) {
  if (!concept.quantum) return null
  const broken = isQuantumBroken(concept)
  return (
    <div className={`model-note quantum-note${broken ? '' : ' is-neutral'}`}>
      <Atom size={16} aria-hidden="true" />
      {broken ? (
        <p><strong>Broken by quantum computers.</strong> Shor's algorithm solves this problem in polynomial time,
          so results that rely on it are not post-quantum.</p>
      ) : (
        <p><strong>Believed post-quantum.</strong> No efficient quantum attack is known.</p>
      )}
    </div>
  )
}

/** A cited paper with the place of the proof in it, a link to it and any further actions. */
function PaperReference({ heading, intro, paper, note, className, children }: {
  heading: ReactNode
  /** A line above the title. */
  intro?: ReactNode
  paper: Paper
  /** A line below the locator. */
  note?: ReactNode
  className?: string
  /** Further links or buttons next to Open paper. */
  children?: ReactNode
}) {
  return (
    <section className={`citation${className ? ` ${className}` : ''}`}>
      <h4>{heading}</h4>
      {intro && <p className="paper-tool">{intro}</p>}
      <p className="paper-title">{paper.title}</p>
      <p>{paper.authors.join(', ')} · {paper.year}</p>
      <p className="paper-locator">{paper.locator}</p>
      {note && <p className="paper-scope">{note}</p>}
      <div className="citation-links">
        <ExternalAnchor href={paper.url} iconSize={16}>Open paper</ExternalAnchor>
        {children}
      </div>
    </section>
  )
}

function SuggestCorrection({ id }: { id: string }) {
  return (
    <p className="detail-suggest">
      <Link to={{ pathname: '/suggest', search: `?edit=${encodeURIComponent(id)}` }}>
        <PencilLine size={16} aria-hidden="true" /> Suggest a correction
      </Link>
    </p>
  )
}

function Count({ count, noun }: { count: number; noun: string }) {
  return <span><strong>{count}</strong> {noun}{count === 1 ? '' : 's'}</span>
}

/** What a separation rules out, for its details. Each class contains the one before it. */
const reductionNotes: Record<ReductionClass, ReactNode> = {
  'fully-black-box': <>No construction can use the premise only as a black box with a security proof that uses
    the adversary only as a black box. Constructions that use the code of the premise or of the adversary are
    not ruled out.</>,
  'semi-black-box': <>No construction can use the premise only as a black box, even with a security proof that
    uses the code of the adversary. Constructions that use the code of the premise are not ruled out.</>,
  relativizing: <>An oracle makes the premise hold and the conclusion fail, so no proof that relativizes can
    derive the conclusion. Only non-relativizing techniques could.</>,
}

function SeparationNote({ reduction }: { reduction: ReductionClass }) {
  return (
    <div className="model-note separation-note">
      <StrikeIcon />
      <p><strong>{reductionLabel(reduction)} separation.</strong> {reductionNotes[reduction]}</p>
    </div>
  )
}

/** A short line about a result: its citation, followed by its premises, model and proof, or its reduction class. */
function relationNote(result: Result) {
  const joint = result.premises.length > 1
  if (isSeparation(result)) {
    return `${citationLabel(result)} · ${reductionLabel(result.reduction)}${joint ? ' · Premises taken together' : ''}`
  }
  return citationLabel(result)
    + (joint ? ' · All premises required' : '')
    + (isRandomOracle(result) ? ' · Random oracle model' : '')
    + (isMachineChecked(result) ? ' · Machine-checked' : '')
}

/** The results that lead into a concept, by their premises, or out of it, by their conclusion. */
function RelationList({ title, results, side, onOpen }: {
  title: string
  results: Result[]
  side: 'premises' | 'conclusion'
  onOpen: (result: Result) => void
}) {
  if (!results.length) return null

  return (
    <section className="relations">
      <h4>{title}</h4>
      <ul>
        {results.map((result) => (
          <li key={result.id}>
            <button type="button" className="relation" onClick={() => onOpen(result)}>
              <span>
                <span className="relation-name">
                  {side === 'premises' ? result.premises.map(conceptName).join(' + ') : conceptName(result.conclusion)}
                </span>
                <small>{relationNote(result)}</small>
              </span>
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** The buttons that select each premise of a result. */
function PremiseList({ heading, premises, onSelect }: {
  heading: string
  premises: string[]
  onSelect: (id: string) => void
}) {
  return (
    <section className="premises">
      <h4>{heading}</h4>
      <ul>
        {premises.map((id) => (
          <li key={id}>
            <button type="button" onClick={() => onSelect(id)}>
              {conceptName(id)}<ChevronRight size={16} aria-hidden="true" />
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
  const [view, updateView] = useViewState()
  const {
    selection, focusId, mode, kinds, direction, depth, randomOracle, quantumBroken, separations: showSeparations, edgeLabels,
  } = view
  const automaticOrientation = useSyncExternalStore(subscribeToViewport, viewportOrientation)
  const orientation = view.orientation ?? automaticOrientation
  const viewMenu = useRef<HTMLDetailsElement>(null)
  const exportMenu = useRef<HTMLDetailsElement>(null)
  const conceptSearch = useRef<HTMLInputElement>(null)
  const browseButton = useRef<HTMLButtonElement>(null)
  const detailsHeading = useRef<HTMLHeadingElement>(null)
  const detailTitle = useRef<HTMLHeadingElement>(null)
  const detailsContent = useRef<HTMLDivElement>(null)
  const focusDetails = useRef(false)
  const activeFocus = mode === 'focus' ? focusId : undefined

  const graph = useMemo(
    () => visibleGraph(concepts, implications, {
      kinds, focusId: activeFocus, direction, depth, randomOracle, quantumBroken, separations: showSeparations,
    }, separations),
    [kinds, activeFocus, direction, depth, randomOracle, quantumBroken, showSeparations],
  )
  const viewResults = useMemo(() => [...graph.implications, ...graph.separations], [graph])
  const { layout, status: layoutStatus } = useGraphLayout(graph, orientation, edgeLabels)
  const searchResults = useMemo(
    () => concepts.filter((concept) => conceptVisible(concept, { kinds, quantumBroken }) && matches(concept, query)),
    [kinds, quantumBroken, query],
  )
  const selectedConcept = selection?.type === 'concept' ? conceptById.get(selection.id) : undefined
  const selectedResult = selection?.type === 'result' ? implicationById.get(selection.id) : undefined
  const selectedSeparation = selection?.type === 'separation' ? separationById.get(selection.id) : undefined
  const mechanization = selectedResult?.mechanization
  const focusedConcept = focusId ? conceptById.get(focusId) : undefined
  useEffect(() => {
    if (detailsContent.current) detailsContent.current.scrollTop = 0
    if (focusDetails.current) {
      detailTitle.current?.focus()
      focusDetails.current = false
    }
  }, [selection])

  useEffect(() => {
    function dismissMenus(event: PointerEvent) {
      for (const menu of [viewMenu.current, exportMenu.current]) {
        if (menu?.open && event.target instanceof Node && !menu.contains(event.target)) menu.open = false
      }
    }
    document.addEventListener('pointerdown', dismissMenus)
    return () => document.removeEventListener('pointerdown', dismissMenus)
  }, [])

  useEffect(() => {
    const previous = document.title
    document.title = 'Graph · ImpliCrypt'
    return () => { document.title = previous }
  }, [])

  // A selection that leaves the visible graph closes, so the details always describe something on the canvas.
  useEffect(() => {
    if (!selection) return
    const shown = { concept: graph.concepts, result: graph.implications, separation: graph.separations }[selection.type]
    const visible = shown.some(({ id }) => id === selection.id)
    if (!visible) updateView({ selection: null })
  }, [graph, selection, updateView])

  /** Selects a concept or result and adjusts the display settings so the graph shows it. */
  function select(next: Selection, moveFocusToDetails = false) {
    focusDetails.current = moveFocusToDetails
    if (next.type === 'concept') {
      const concept = conceptById.get(next.id)!
      updateView({
        selection: next,
        focusId: next.id,
        kinds: kinds.has(concept.kind) ? kinds : new Set([...kinds, concept.kind]),
        quantumBroken: quantumBroken || isQuantumBroken(concept),
      })
      return
    }

    const result: Result = next.type === 'separation' ? separationById.get(next.id)! : implicationById.get(next.id)!
    const separation = isSeparation(result)
    const nextKinds = new Set(kinds)
    for (const id of [...result.premises, result.conclusion]) nextKinds.add(conceptById.get(id)!.kind)
    const changes: Partial<ViewState> = {
      selection: next,
      kinds: nextKinds.size === kinds.size ? kinds : nextKinds,
      randomOracle: randomOracle || (!separation && isRandomOracle(result)),
      quantumBroken: quantumBroken
        || [...result.premises, result.conclusion].some((id) => isQuantumBroken(conceptById.get(id)!)),
      separations: showSeparations || separation,
    }

    if (activeFocus) {
      const shows = (nextDirection: Direction) => {
        const view = visibleGraph(concepts, implications, {
          kinds: nextKinds, focusId: activeFocus, direction: nextDirection, depth,
          randomOracle: changes.randomOracle, quantumBroken: changes.quantumBroken, separations: changes.separations,
        }, separations)
        return (separation ? view.separations : view.implications).some(({ id }) => id === result.id)
      }
      if (!shows(direction)) {
        if (shows('both')) changes.direction = 'both'
        else changes.mode = 'all'
      }
    }
    updateView(changes)
  }

  function openResult(result: Result) {
    select({ type: isSeparation(result) ? 'separation' : 'result', id: result.id }, true)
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
    updateView(focusedConcept && !next.has(focusedConcept.kind)
      ? { kinds: next, focusId: undefined, mode: 'all' }
      : { kinds: next })
  }

  function toggleQuantumBroken(show: boolean) {
    updateView(!show && focusedConcept && isQuantumBroken(focusedConcept)
      ? { quantumBroken: show, focusId: undefined, mode: 'all' }
      : { quantumBroken: show })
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
                <button type="button" aria-pressed={mode === 'all'} onClick={() => updateView({ mode: 'all' })}>Full graph</button>
                <button type="button" aria-pressed={mode === 'focus'} disabled={!focusedConcept}
                  title={focusedConcept ? undefined : 'Select a concept to enable Focus'}
                  onClick={() => updateView({ mode: 'focus' })}><Crosshair size={16} aria-hidden="true" /> Focus</button>
              </div>

              <div className="bar-menus">
                <ExportMenu menuRef={exportMenu} layout={layout} layoutReady={layoutStatus === 'ready'}
                  results={viewResults} edgeLabels={edgeLabels} focusId={activeFocus} shareUrl={shareUrl(view)} />
                <details className="view-menu" ref={viewMenu} onKeyDown={closeMenuOnEscape}>
                  <summary className="view-toggle">
                    <SlidersHorizontal size={16} aria-hidden="true" /> <span className="menu-label">Display</span> <ChevronDown size={16} aria-hidden="true" />
                  </summary>
                  <div className="view-popover display-popover">
                    <fieldset>
                      <legend>Show</legend>
                      {conceptKinds.map((kind) => (
                        <label className="check-field" key={kind}>
                          <input type="checkbox" checked={kinds.has(kind)} onChange={() => toggleKind(kind)} />
                          {kindLabel(kind, true)}
                        </label>
                      ))}
                      <label className="check-field">
                        <input type="checkbox" checked={randomOracle}
                          onChange={(event) => updateView({ randomOracle: event.target.checked })} />
                        Random oracle results
                      </label>
                      <label className="check-field">
                        <input type="checkbox" checked={showSeparations}
                          onChange={(event) => updateView({ separations: event.target.checked })} />
                        Separations
                      </label>
                      <label className="check-field">
                        <input type="checkbox" checked={quantumBroken}
                          onChange={(event) => toggleQuantumBroken(event.target.checked)} />
                        Quantum-vulnerable assumptions
                      </label>
                      <label className="check-field">
                        <input type="checkbox" checked={edgeLabels} onChange={(event) => updateView({ edgeLabels: event.target.checked })} />
                        Citation labels
                      </label>
                    </fieldset>
                    <fieldset>
                      <legend>Layout</legend>
                      <div className="segmented">
                        <button type="button" aria-pressed={orientation === 'LR'} onClick={() => updateView({ orientation: 'LR' })}>Horizontal</button>
                        <button type="button" aria-pressed={orientation === 'TB'} onClick={() => updateView({ orientation: 'TB' })}>Vertical</button>
                      </div>
                    </fieldset>
                  </div>
                </details>
              </div>
            </div>

            {activeFocus && (
              <div className="focus-bar">
                <span className="focus-label"><Crosshair size={16} aria-hidden="true" /> {focusedConcept?.name}</span>
                <div className="path-controls">
                  <label>
                    <span className="sr-only">Direction</span>
                    <select value={direction} onChange={(event) => updateView({ direction: event.target.value as Direction })}>
                      {directionOptions.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  </label>
                  <label>
                    <span className="sr-only">Depth</span>
                    <select value={depth} onChange={(event) => updateView({ depth: Number(event.target.value) as Depth })}>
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
            <GraphCanvas layout={layout} layoutStatus={layoutStatus} selection={selection} edgeLabels={edgeLabels}
              onSelect={select}>
              <div className="graph-counts" role="status">
                <Count count={graph.concepts.length} noun="concept" />
                <Count count={graph.implications.length} noun="result" />
                {showSeparations && <Count count={graph.separations.length} noun="separation" />}
              </div>
              {selection && (
                <InPageLink className="details-jump" target="details-title">View details <ArrowDown size={16} aria-hidden="true" /></InPageLink>
              )}
            </GraphCanvas>
            <div className="graph-legend" role="group" aria-label="Graph legend">
              {conceptKinds.map((kind) => <span key={kind}><KindMark kind={kind} /> {kindLabel(kind)}</span>)}
              <span><span className="and-mark">AND</span> All premises required</span>
              <span><RomMark /> Random oracle model</span>
              <span><SealIcon /> Machine-checked proof</span>
              <span><StrikeIcon /> Separation</span>
            </div>
          </section>

          <aside className="details-panel" id="details" aria-labelledby="details-title">
            <div className="panel-heading">
              <h2 id="details-title" ref={detailsHeading} tabIndex={-1}>Details</h2>
              {selection && (
                <button type="button" className="icon-button" aria-label="Clear selection" onClick={() => {
                  updateView({ selection: null })
                  detailsHeading.current?.focus({ preventScroll: true })
                }}>
                  <X size={16} aria-hidden="true" />
                </button>
              )}
            </div>
            <div className="details-content" ref={detailsContent}>
              {selectedConcept && (
                <article>
                  <div className="detail-kind"><KindMark kind={selectedConcept.kind} /> {kindLabel(selectedConcept.kind)}</div>
                  <h3 className="detail-title" ref={detailTitle} tabIndex={-1}>{selectedConcept.name}</h3>
                  <QuantumNote concept={selectedConcept} />
                  <p>{selectedConcept.description}</p>
                  <button className="focus-button" type="button" aria-pressed={mode === 'focus'}
                    onClick={() => updateView({ mode: mode === 'focus' ? 'all' : 'focus' })}>
                    <Crosshair size={16} aria-hidden="true" /> {mode === 'focus' ? 'Show full graph' : 'Focus on this concept'}
                  </button>
                  <RelationList title="Incoming" side="premises" onOpen={openResult}
                    results={implications.filter((result) => result.conclusion === selectedConcept.id)} />
                  <RelationList title="Outgoing" side="conclusion" onOpen={openResult}
                    results={implications.filter((result) => result.premises.includes(selectedConcept.id))} />
                  <RelationList title="Not implied by" side="premises" onOpen={openResult}
                    results={separations.filter((result) => result.conclusion === selectedConcept.id)} />
                  <RelationList title="Does not imply" side="conclusion" onOpen={openResult}
                    results={separations.filter((result) => result.premises.includes(selectedConcept.id))} />
                </article>
              )}

              {selectedResult && (
                <article>
                  <div className="detail-kind"><GitFork size={16} aria-hidden="true" /> Implication</div>
                  <h3 className="detail-title" ref={detailTitle} tabIndex={-1}>{conceptName(selectedResult.conclusion)}</h3>
                  {isRandomOracle(selectedResult) && (
                    <div className="model-note">
                      <RomMark />
                      <p><strong>Random oracle model.</strong> The proof treats a hash function as a truly random
                        function, so it is a heuristic argument for any concrete hash.</p>
                    </div>
                  )}
                  <p>{selectedResult.statement}</p>
                  <PremiseList heading={selectedResult.premises.length === 1 ? 'Premise' : 'Required together'}
                    premises={selectedResult.premises} onSelect={(id) => select({ type: 'concept', id }, true)} />
                  <PaperReference heading="Proof reference" paper={selectedResult.paper}>
                    <CopyButton className="citation-copy" text={() => resultBibtex(selectedResult)} copiedLabel="BibTeX copied">
                      <Copy size={16} aria-hidden="true" /> Copy BibTeX
                    </CopyButton>
                  </PaperReference>
                  {mechanization && (
                    <PaperReference className="mechanization" heading={<><SealIcon /> Machine-checked proof</>}
                      intro={`Verified in ${mechanization.tool}`} paper={mechanization.paper} note={mechanization.scope}>
                      {mechanization.artifact && (
                        <ExternalAnchor href={mechanization.artifact} iconSize={16}>View formal proof</ExternalAnchor>
                      )}
                    </PaperReference>
                  )}
                  <SuggestCorrection id={selectedResult.id} />
                </article>
              )}

              {selectedSeparation && (
                <article>
                  <div className="detail-kind"><StrikeIcon /> Separation</div>
                  <h3 className="detail-title" ref={detailTitle} tabIndex={-1}>{conceptName(selectedSeparation.conclusion)}</h3>
                  <SeparationNote reduction={selectedSeparation.reduction} />
                  <p>{selectedSeparation.statement}</p>
                  <PremiseList heading={selectedSeparation.premises.length === 1 ? 'Premise' : 'Premises, even together'}
                    premises={selectedSeparation.premises} onSelect={(id) => select({ type: 'concept', id }, true)} />
                  <PaperReference heading="Separation reference" paper={selectedSeparation.paper}>
                    <CopyButton className="citation-copy" text={() => resultBibtex(selectedSeparation)} copiedLabel="BibTeX copied">
                      <Copy size={16} aria-hidden="true" /> Copy BibTeX
                    </CopyButton>
                  </PaperReference>
                  <SuggestCorrection id={selectedSeparation.id} />
                </article>
              )}

              {!selection && (
                <div className="details-empty">
                  <h3>Reading the graph</h3>
                  <ul>
                    <li><span className="reading-mark"><KindMark kind="primitive" /></span><span><strong>Select a concept</strong> to see what it implies and what implies it.</span></li>
                    <li><ArrowRight size={16} aria-hidden="true" /><span><strong>Select an arrow</strong> to read the result and find its proof.</span></li>
                    <li><StrikeIcon /><span><strong>A struck arrow</strong> is a separation: a paper shows that no construction of the stated kind gets from the premise to the conclusion.</span></li>
                    <li><FilePlus2 size={16} aria-hidden="true" /><span><strong>Missing a result?</strong> <Link to="/suggest">Suggest one</Link> with the paper that proves it.</span></li>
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
