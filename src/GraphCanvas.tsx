import { useEffect, useMemo, useRef } from 'react'
import type { KeyboardEvent } from 'react'
import {
  Background, BackgroundVariant, BaseEdge, Handle, MarkerType, MiniMap, ReactFlow, getNodesBounds,
  useReactFlow, useStore,
} from '@xyflow/react'
import type { EdgeProps, NodeProps } from '@xyflow/react'
import { Maximize, Minus, Plus } from 'lucide-react'
import type { AtlasEdge, AtlasNode } from './layout'

export type Selection = { type: 'concept' | 'result'; id: string }

const resultStroke = '#596882'
const selectedStroke = '#5b41c9'

function NodeHandles({ sourcePosition, targetPosition }: NodeProps<AtlasNode>) {
  return (
    <>
      {targetPosition && <Handle type="target" position={targetPosition} isConnectable={false} />}
      {sourcePosition && <Handle type="source" position={sourcePosition} isConnectable={false} />}
    </>
  )
}

function ConceptNode(props: NodeProps<AtlasNode>) {
  const { data, selected } = props
  const concept = data.concept!
  return (
    <div className={`concept-node ${concept.kind}${selected ? ' is-selected' : ''}${data.context ? ' is-context' : ''}`}>
      <NodeHandles {...props} />
      <div className="node-meta">
        <span className={`kind-mark ${concept.kind}`} />
        <span>{data.context ? 'Also required' : concept.kind}</span>
      </div>
      <span className="node-name">{concept.name}</span>
    </div>
  )
}

function AndNode(props: NodeProps<AtlasNode>) {
  return (
    <div className={`and-node${props.selected ? ' is-selected' : ''}`}>
      <NodeHandles {...props} />
      AND
    </div>
  )
}

function ImplicationEdge({ id, data, selected, markerEnd, label }: EdgeProps<AtlasEdge>) {
  if (!data?.path) return null

  const premise = data.part === 'premise'
  return (
    <BaseEdge
      id={id}
      path={data.path}
      markerEnd={markerEnd}
      interactionWidth={16}
      style={{
        stroke: selected ? selectedStroke : premise ? '#a16b20' : resultStroke,
        strokeWidth: selected ? 2.2 : 1.65,
        strokeLinecap: 'round',
        strokeDasharray: premise ? '5 4' : undefined,
      }}
      label={label}
      labelX={data.labelPoint?.x}
      labelY={data.labelPoint?.y}
      labelStyle={{ fill: '#3e4b65', fontSize: 12, fontWeight: 600 }}
      labelBgStyle={{ fill: '#fff', fillOpacity: 0.96 }}
      labelBgPadding={[6, 4]}
      labelBgBorderRadius={4}
    />
  )
}

const nodeTypes = { concept: ConceptNode, and: AndNode }
const edgeTypes = { implication: ImplicationEdge }
const flowAria = {
  'node.a11yDescription.default': 'Press Enter to open concept or implication details.',
  'edge.a11yDescription.default': 'Press Enter to open implication details.',
}
const minZoom = 0.01
const maxZoom = 2.2

function nodeColor(node: AtlasNode) {
  if (node.type === 'and') return '#bc8b47'
  return node.data.concept?.kind === 'assumption' ? '#3d929c' : '#8878d6'
}

type Layout = { nodes: AtlasNode[]; edges: AtlasEdge[] }

interface Props {
  layout: Layout
  selection: Selection | null
  edgeLabels: boolean
  onSelect: (selection: Selection) => void
}

export function GraphCanvas({ layout, selection, edgeLabels, onSelect }: Props) {
  const flow = useReactFlow<AtlasNode, AtlasEdge>()
  const viewportReady = useStore((state) => state.panZoom !== null && state.width > 0 && state.height > 0)
  const width = useStore((state) => state.width)
  const height = useStore((state) => state.height)
  const lastView = useRef<{ layout: Layout; width: number; height: number; selection: Selection | null } | null>(null)
  const nodes = useMemo(() => layout.nodes.map((node) => ({
    ...node,
    selected: selection?.type === 'concept'
      ? node.id === selection.id
      : selection?.type === 'result' && node.data.resultId === selection.id,
  })), [layout, selection])
  const edges = useMemo(() => layout.edges.map((edge) => {
    const selected = selection?.type === 'result' && edge.data?.resultId === selection.id
    return {
      ...edge,
      selected,
      label: edgeLabels ? edge.label : undefined,
      markerEnd: edge.data?.part === 'result' ? {
        type: MarkerType.Arrow,
        color: selected ? selectedStroke : resultStroke,
        width: 24,
        height: 24,
        markerUnits: 'userSpaceOnUse',
        strokeWidth: 1.5,
      } : undefined,
    }
  }), [layout, selection, edgeLabels])

  function fitGraph() {
    if (layout.nodes.length) {
      void flow.fitBounds(getNodesBounds(layout.nodes), { padding: 0.16, duration: 180 })
    }
  }

  useEffect(() => {
    if (!viewportReady) return

    const previous = lastView.current
    lastView.current = { layout, width, height, selection }
    if (previous?.layout !== layout || previous.width !== width || previous.height !== height) {
      if (layout.nodes.length) {
        const bounds = getNodesBounds(layout.nodes)
        const readingZoom = 0.62
        if (!previous && width < 470 && bounds.width * readingZoom > width) {
          void flow.setCenter(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2, { zoom: readingZoom })
        } else {
          void flow.fitBounds(bounds, { padding: 0.16, duration: previous ? 180 : 0 })
        }
      }
    } else if (selection?.type === 'concept' && selection !== previous.selection) {
      const node = layout.nodes.find(({ id }) => id === selection.id)
      if (node) {
        void flow.setCenter(
          node.position.x + (node.width ?? 0) / 2,
          node.position.y + (node.height ?? 0) / 2,
          { zoom: Math.max(flow.getZoom(), 0.85), duration: 180 },
        )
      }
    }
  }, [flow, layout, selection, viewportReady, width, height])

  function selectNode(node: AtlasNode) {
    onSelect(node.data.resultId
      ? { type: 'result', id: node.data.resultId }
      : { type: 'concept', id: node.id })
  }

  function selectEdge(edge: AtlasEdge) {
    if (edge.data) onSelect({ type: 'result', id: edge.data.resultId })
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
        if (node) selectNode(node)
        else if (edge) selectEdge(edge)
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
      const { x, y, zoom } = flow.getViewport()
      void flow.setViewport({ x: x + shift[0], y: y + shift[1], zoom })
    } else if (event.key === '+' || event.key === '=' || event.key === '-') {
      event.preventDefault()
      if (event.key === '-') void flow.zoomOut()
      else void flow.zoomIn()
    }
  }

  return (
    <div
      className="graph-canvas"
      role="region"
      aria-label="Implication graph. Use arrow keys to pan and plus or minus to zoom."
      tabIndex={0}
      onKeyDownCapture={handleKeys}
    >
      <ReactFlow<AtlasNode, AtlasEdge>
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodeClick={(_, node) => selectNode(node)}
        onEdgeClick={(_, edge) => selectEdge(edge)}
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
        <Background variant={BackgroundVariant.Dots} gap={21} size={1.2} color="#c3ccde" />
        {nodes.length > 0 && (
          <MiniMap<AtlasNode> position="bottom-right" nodeColor={nodeColor} nodeBorderRadius={5} pannable zoomable
            style={width < 470 ? { width: 112, height: 72 } : { width: 148, height: 91 }}
            maskColor="rgba(210, 218, 234, .52)" ariaLabel="Graph minimap" />
        )}
      </ReactFlow>
      {nodes.length === 0 && <p className="graph-empty">No concepts match the current filters.</p>}
      <div className="zoom-controls" aria-label="Graph controls">
        <button type="button" aria-label="Zoom in" title="Zoom in" onClick={() => void flow.zoomIn({ duration: 150 })}><Plus size={18} /></button>
        <button type="button" aria-label="Zoom out" title="Zoom out" onClick={() => void flow.zoomOut({ duration: 150 })}><Minus size={18} /></button>
        <button type="button" aria-label="Fit graph" title="Fit graph" onClick={fitGraph}><Maximize size={16} /></button>
      </div>
    </div>
  )
}
