import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react'
import {
  Background, BackgroundVariant, BaseEdge, Handle, MarkerType, MiniMap, ReactFlow, getNodesBounds,
  useReactFlow, useStore,
} from '@xyflow/react'
import type { EdgeProps, NodeProps } from '@xyflow/react'
import { Maximize, Minus, Plus } from 'lucide-react'
import { conceptAcronym } from './catalog'
import { ConceptCard } from './ConceptCard'
import {
  andVariant, displayedLabel, edgeDash, edgeVariant, edgeWidth, isLongName, labelFontSize, labelFontWeight, labelPadding,
  nodeCenter, sealGap, sealSize, tintedLabel,
} from './layout'
import { mediaMatches } from './media'
import { Seal } from './Seal'
import { Strike } from './Strike'
import type { AndVariant, EdgeVariant, GraphEdge, GraphNode, Layout } from './layout'

/** A selected concept, implication (`result`) or separation, by its ID. */
export type Selection = { type: 'concept' | 'result' | 'separation'; id: string }

const edgeStroke: Record<EdgeVariant, string> = {
  premise: 'var(--joint)',
  'random-oracle': 'var(--rom-line)',
  result: 'var(--result-edge)',
  separation: 'var(--separation-line)',
}

/** The text and background colors of the tinted labels. */
const labelTint: Partial<Record<EdgeVariant, { text: string; fill: string; stroke: string }>> = {
  'random-oracle': { text: 'var(--rom)', fill: 'var(--rom-soft)', stroke: 'var(--rom-line)' },
  separation: { text: 'var(--separation)', fill: 'var(--separation-soft)', stroke: 'var(--separation-line)' },
}
const andStroke: Record<AndVariant, string> = {
  separation: 'var(--separation-line)',
  'random-oracle': 'var(--rom-line)',
  joint: 'var(--joint)',
}
const selectedStroke = 'var(--accent)'

function NodeHandles({ sourcePosition, targetPosition }: NodeProps<GraphNode>) {
  return (
    <>
      {targetPosition && <Handle type="target" position={targetPosition} isConnectable={false} />}
      {sourcePosition && <Handle type="source" position={sourcePosition} isConnectable={false} />}
    </>
  )
}

function ConceptNode(props: NodeProps<GraphNode>) {
  const { data, selected } = props
  const concept = data.concept!
  const acronym = conceptAcronym(concept)
  return (
    <ConceptCard kind={concept.kind} acronym={acronym} name={concept.name} context={data.context} selected={selected}
      data-acronym={Boolean(acronym)} data-long={isLongName(concept.name)}>
      <NodeHandles {...props} />
    </ConceptCard>
  )
}

function AndNode(props: NodeProps<GraphNode>) {
  const { selected, data } = props
  const variant = andVariant(data)
  const classes = ['and-node', selected && 'is-selected', variant !== 'joint' && `is-${variant}`]
  return (
    <div className={classes.filter(Boolean).join(' ')}>
      <NodeHandles {...props} />
      AND
    </div>
  )
}

/**
 * The label of a machine-checked result: the seal followed by any label text in one pill, or the seal alone
 * on the arrow when there is no text. It reuses React Flow's label classes so it looks like the other labels.
 */
function SealedLabel({ x, y, text, textStyle, backgroundStyle }: {
  x: number
  y: number
  text?: string
  textStyle: CSSProperties
  backgroundStyle: CSSProperties
}) {
  const textElement = useRef<SVGTextElement>(null)
  const [textWidth, setTextWidth] = useState(0)
  useLayoutEffect(() => {
    setTextWidth(textElement.current?.getBBox().width ?? 0)
  }, [text])

  if (text === undefined) {
    return <g className="edge-seal is-standalone" transform={`translate(${x} ${y})`}><Seal /></g>
  }

  const [paddingX, paddingY] = labelPadding
  const width = paddingX * 2 + sealSize + sealGap + textWidth
  const height = sealSize + paddingY * 2
  return (
    <g className="react-flow__edge-textwrapper" transform={`translate(${x - width / 2} ${y - height / 2})`}>
      <rect className="react-flow__edge-textbg" width={width} height={height} rx={4} ry={4} style={backgroundStyle} />
      <g className="edge-seal" transform={`translate(${paddingX + sealSize / 2} ${height / 2})`}><Seal /></g>
      <text ref={textElement} className="react-flow__edge-text" x={paddingX + sealSize + sealGap} y={height / 2}
        dominantBaseline="central" style={textStyle}>{text}</text>
    </g>
  )
}

function ImplicationEdge({ id, data, selected, markerEnd, label }: EdgeProps<GraphEdge>) {
  if (!data?.path) return null

  const variant = edgeVariant(data)
  const tint = labelTint[variant]
  const sealed = data.machineChecked && variant !== 'premise' && data.labelPoint !== undefined
  const textStyle: CSSProperties = {
    fill: tint?.text ?? 'var(--text-muted)', fontSize: labelFontSize, fontWeight: labelFontWeight(tintedLabel(variant)),
  }
  const backgroundStyle: CSSProperties = tint
    ? { fill: tint.fill, fillOpacity: 1, stroke: tint.stroke, strokeWidth: 1 }
    : { fill: 'var(--surface)', fillOpacity: 0.96 }
  return (
    <>
      <BaseEdge
        id={id}
        path={data.path}
        markerEnd={markerEnd}
        interactionWidth={16}
        style={{
          stroke: selected ? selectedStroke : edgeStroke[variant],
          strokeWidth: selected ? 2.6 : edgeWidth,
          strokeLinecap: 'round',
          strokeDasharray: edgeDash[variant],
        }}
        label={sealed ? undefined : label}
        labelX={data.labelPoint?.x}
        labelY={data.labelPoint?.y}
        labelStyle={textStyle}
        labelBgStyle={backgroundStyle}
        labelBgPadding={labelPadding}
        labelBgBorderRadius={4}
      />
      {data.strike && (
        <g className={`edge-strike-mark${selected ? ' is-selected' : ''}`}><Strike point={data.strike} /></g>
      )}
      {sealed && (
        <SealedLabel x={data.labelPoint!.x} y={data.labelPoint!.y} text={typeof label === 'string' ? label : undefined}
          textStyle={textStyle} backgroundStyle={backgroundStyle} />
      )}
    </>
  )
}

const nodeTypes = { concept: ConceptNode, and: AndNode }
const edgeTypes = { implication: ImplicationEdge }
const flowAria = {
  'node.a11yDescription.default': 'Press Enter to open concept or result details.',
  'edge.a11yDescription.default': 'Press Enter to open result details.',
}
const minZoom = 0.01
const maxZoom = 2.2

function nodeColor(node: GraphNode) {
  if (node.type === 'and') return andStroke[andVariant(node.data)]
  return node.data.concept?.kind === 'assumption' ? 'var(--assumption)' : 'var(--primitive)'
}

/** The selection type of the record behind an AND node or an edge. */
function resultType(data: { separation?: boolean }): Exclude<Selection['type'], 'concept'> {
  return data.separation ? 'separation' : 'result'
}

function animationDuration() {
  return mediaMatches('(prefers-reduced-motion: reduce)') ? 0 : 180
}

function ZoomControls({ onFit, onZoom, empty }: { onFit: () => void; onZoom: () => void; empty: boolean }) {
  const { zoomIn, zoomOut } = useReactFlow()
  const percent = useStore((state) => Math.round(state.transform[2] * 100))

  return (
    <div className="zoom-controls" role="group" aria-label="Graph controls">
      <button type="button" aria-label="Zoom out" title="Zoom out" disabled={empty}
        onClick={() => {
          onZoom()
          void zoomOut({ duration: animationDuration() })
        }}><Minus size={16} aria-hidden="true" /></button>
      <span className="zoom-level">{empty ? '—' : `${percent}%`}</span>
      <button type="button" aria-label="Zoom in" title="Zoom in" disabled={empty}
        onClick={() => {
          onZoom()
          void zoomIn({ duration: animationDuration() })
        }}><Plus size={16} aria-hidden="true" /></button>
      <button type="button" className="fit-button" aria-label="Fit graph" title="Fit graph" disabled={empty}
        onClick={onFit}><Maximize size={16} aria-hidden="true" /></button>
    </div>
  )
}

interface Props {
  layout: Layout
  layoutStatus: 'pending' | 'ready' | 'error'
  selection: Selection | null
  edgeLabels: boolean
  onSelect: (selection: Selection, moveFocusToDetails?: boolean) => void
  children: ReactNode
}

export function GraphCanvas({ layout, layoutStatus, selection, edgeLabels, onSelect, children }: Props) {
  const flow = useReactFlow<GraphNode, GraphEdge>()
  const viewportReady = useStore((state) => state.panZoom !== null && state.width > 0 && state.height > 0)
  const width = useStore((state) => state.width)
  const height = useStore((state) => state.height)
  const overview = useStore((state) => state.transform[2] < 0.56)
  const lastView = useRef<{ layout: Layout; width: number; height: number; selection: Selection | null } | null>(null)
  // Whether the reader has panned or zoomed since the last automatic fit. A resize then keeps their view, which
  // matters on phones, where the canvas height follows the browser toolbar as the page scrolls.
  const userMoved = useRef(false)
  const nodes = useMemo(() => layout.nodes.map((node) => ({
    ...node,
    selected: selection?.type === 'concept'
      ? node.id === selection.id
      : selection !== null && node.data.resultId === selection.id && resultType(node.data) === selection.type,
  })), [layout, selection])
  const edges = useMemo(() => layout.edges.map((edge) => {
    const selected = selection !== null && selection.type !== 'concept' && edge.data?.resultId === selection.id
      && resultType(edge.data) === selection.type
    const variant = edgeVariant(edge.data)
    return {
      ...edge,
      selected,
      label: displayedLabel(edge, edgeLabels),
      markerEnd: variant !== 'premise' ? {
        type: MarkerType.Arrow,
        color: selected ? selectedStroke : edgeStroke[variant],
        width: 24,
        height: 24,
        markerUnits: 'userSpaceOnUse',
        strokeWidth: 1.5,
      } : undefined,
    }
  }), [layout, selection, edgeLabels])

  function fitGraph() {
    if (layout.nodes.length) {
      userMoved.current = false
      void flow.fitBounds(getNodesBounds(layout.nodes), { padding: 0.1, duration: animationDuration() })
    }
  }

  useEffect(() => {
    if (!viewportReady || layoutStatus !== 'ready' || !layout.nodes.length) return

    const previous = lastView.current
    lastView.current = { layout, width, height, selection }
    const resized = previous !== null && (previous.width !== width || previous.height !== height)
    if (previous?.layout !== layout || (resized && !userMoved.current)) {
      userMoved.current = false
      const bounds = getNodesBounds(layout.nodes)
      const readingZoom = Math.min(0.52, height / (bounds.height * 1.08))
      if (!previous && width < 480 && bounds.width * readingZoom > width) {
        // Keep this readable view when the toolbar resizes the canvas; a full fit would be too small to read.
        userMoved.current = true
        void flow.setCenter(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2, { zoom: readingZoom })
      } else {
        void flow.fitBounds(bounds, { padding: 0.1, duration: previous ? animationDuration() : 0 })
      }
    } else if (selection?.type === 'concept' && selection !== previous?.selection) {
      const node = layout.nodes.find(({ id }) => id === selection.id)
      if (node) {
        userMoved.current = true
        const { x, y } = nodeCenter(node)
        void flow.setCenter(x, y, { zoom: Math.max(flow.getZoom(), 0.85), duration: animationDuration() })
      }
    }
  }, [flow, layout, layoutStatus, selection, viewportReady, width, height])

  function selectNode(node: GraphNode, moveFocusToDetails = false) {
    onSelect(node.data.resultId
      ? { type: resultType(node.data), id: node.data.resultId }
      : { type: 'concept', id: node.id }, moveFocusToDetails)
  }

  function selectEdge(edge: GraphEdge, moveFocusToDetails = false) {
    if (edge.data) onSelect({ type: resultType(edge.data), id: edge.data.resultId }, moveFocusToDetails)
  }

  function handleKeys(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Enter' || event.key === ' ') {
      const target = event.target as Element
      const nodeId = target.closest('.react-flow__node')?.getAttribute('data-id')
      const edgeId = target.closest('.react-flow__edge')?.getAttribute('data-id')
      const node = nodes.find(({ id }) => id === nodeId)
      const edge = edges.find(({ id }) => id === edgeId)
      if (node || edge) {
        event.preventDefault()
        event.stopPropagation()
        if (node) selectNode(node, true)
        else if (edge) selectEdge(edge, true)
      }
    }

    if (event.target !== event.currentTarget) return
    const shifts: Record<string, [number, number]> = {
      ArrowLeft: [54, 0],
      ArrowRight: [-54, 0],
      ArrowUp: [0, 54],
      ArrowDown: [0, -54],
    }
    const shift = shifts[event.key]
    if (shift) {
      event.preventDefault()
      userMoved.current = true
      const { x, y, zoom } = flow.getViewport()
      void flow.setViewport({ x: x + shift[0], y: y + shift[1], zoom })
    } else if (event.key === '+' || event.key === '=' || event.key === '-') {
      event.preventDefault()
      userMoved.current = true
      if (event.key === '-') void flow.zoomOut()
      else void flow.zoomIn()
    }
  }

  return (
    <>
      <div
        className="graph-canvas"
        id="graph-canvas"
        data-overview={overview}
        data-layout-pending={layoutStatus === 'pending'}
        role="region"
        aria-label="Implication graph. Use arrow keys to pan and plus or minus to zoom."
        tabIndex={0}
        onKeyDownCapture={handleKeys}
      >
        <ReactFlow<GraphNode, GraphEdge>
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodeClick={(_, node) => selectNode(node)}
          onEdgeClick={(_, edge) => selectEdge(edge)}
          onMoveStart={(event) => {
            if (event) userMoved.current = true
          }}
          ariaLabelConfig={flowAria}
          nodesDraggable={false}
          nodesConnectable={false}
          edgesReconnectable={false}
          zoomOnDoubleClick={false}
          onlyRenderVisibleElements={layout.nodes.length > 150}
          minZoom={minZoom}
          maxZoom={maxZoom}
          deleteKeyCode={null}
        >
          <Background variant={BackgroundVariant.Lines} gap={56} color="var(--canvas-grid)" lineWidth={0.7} />
          {layout.nodes.length > 1 && width >= 480 && (
            <MiniMap<GraphNode> position="bottom-right" nodeColor={nodeColor} nodeBorderRadius={4} pannable zoomable
              style={{ width: 128, height: 78 }} maskColor="var(--minimap-mask)" ariaLabel="Graph minimap" />
          )}
        </ReactFlow>
        {layoutStatus === 'error' && (
          <div className="graph-empty">
            <p role="alert">Could not load the graph layout.</p>
            <button type="button" className="focus-button" onClick={() => window.location.reload()}>Reload view</button>
          </div>
        )}
        {layoutStatus === 'ready' && nodes.length === 0 && (
          <div className="graph-empty">
            <strong>No visible concepts</strong>
            <p>Enable Primitives or Assumptions in Display.</p>
          </div>
        )}
      </div>
      <div className="graph-status">
        <ZoomControls onFit={fitGraph} onZoom={() => { userMoved.current = true }} empty={!nodes.length} />
        {children}
      </div>
    </>
  )
}
