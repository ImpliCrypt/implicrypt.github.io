import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { conceptById, implicationById } from './catalog'
import type { ConceptKind } from './catalog'
import type { Depth, Direction, Orientation } from './graph'
import type { Selection } from './GraphCanvas'

export type ViewMode = 'all' | 'focus'

/** Everything a shared link restores: the graph scope, the display settings and the selection. */
export interface ViewState {
  /** The concept Focus centers on. It is also the last selected concept. */
  focusId?: string
  mode: ViewMode
  kinds: ReadonlySet<ConceptKind>
  direction: Direction
  depth: Depth
  randomOracle: boolean
  /** Whether assumptions broken by Shor's algorithm, and the results that use them, are shown. */
  quantumBroken: boolean
  edgeLabels: boolean
  /** The layout chosen by the reader. Undefined until they choose, so the viewport decides. */
  orientation?: Orientation
  selection: Selection | null
}

export const allKinds: ReadonlySet<ConceptKind> = new Set(['primitive', 'assumption'])

export const defaultViewState: ViewState = {
  mode: 'all',
  kinds: allKinds,
  direction: 'both',
  depth: Infinity,
  randomOracle: true,
  quantumBroken: true,
  edgeLabels: false,
  selection: null,
}

/** Reads a view from URL parameters. Unknown IDs and invalid values fall back to the defaults. */
export function parseViewState(params: URLSearchParams): ViewState {
  const conceptId = (name: string) => {
    const id = params.get(name)
    return id !== null && conceptById.has(id) ? id : undefined
  }
  const focus = conceptId('focus')
  const concept = conceptId('concept')
  const resultParam = params.get('result')
  const result = resultParam !== null && implicationById.has(resultParam) ? resultParam : undefined

  const show = params.get('show')
  const kinds: ReadonlySet<ConceptKind> = show === 'none'
    ? new Set()
    : show === 'primitive' || show === 'assumption' ? new Set([show]) : allKinds
  const dir = params.get('dir')
  const depth = Number(params.get('depth'))
  const layout = params.get('layout')

  return {
    focusId: focus ?? concept,
    mode: focus ? 'focus' : 'all',
    kinds,
    direction: dir === 'outgoing' || dir === 'incoming' ? dir : 'both',
    depth: depth === 1 || depth === 2 || depth === 3 ? depth : Infinity,
    randomOracle: params.get('rom') !== '0',
    quantumBroken: params.get('quantum') !== '0',
    edgeLabels: params.get('labels') === '1',
    orientation: layout === 'lr' ? 'LR' : layout === 'tb' ? 'TB' : undefined,
    selection: concept ? { type: 'concept', id: concept } : result ? { type: 'result', id: result } : null,
  }
}

/** Writes a view as URL parameters, leaving out default values so the default view keeps a bare URL. */
export function serializeViewState(view: ViewState): URLSearchParams {
  const params = new URLSearchParams()
  if (view.mode === 'focus' && view.focusId) params.set('focus', view.focusId)
  if (view.selection) params.set(view.selection.type, view.selection.id)
  if (view.direction !== 'both') params.set('dir', view.direction)
  if (view.depth !== Infinity) params.set('depth', String(view.depth))
  if (view.kinds.size === 0) params.set('show', 'none')
  else if (view.kinds.size === 1) params.set('show', [...view.kinds][0])
  if (!view.randomOracle) params.set('rom', '0')
  if (!view.quantumBroken) params.set('quantum', '0')
  if (view.edgeLabels) params.set('labels', '1')
  if (view.orientation) params.set('layout', view.orientation.toLowerCase())
  return params
}

// Marks the navigations this hook makes, so it can tell them apart from links the reader opens.
const syncState = { implicryptView: true }

function isSync(state: unknown) {
  return typeof state === 'object' && state !== null && 'implicryptView' in state
}

/**
 * Keeps the view in the URL search parameters. Changes replace the current history entry, and a URL
 * opened on the page, for example a pasted link, replaces the view.
 */
export function useViewState() {
  const location = useLocation()
  const navigate = useNavigate()
  const [store, setStore] = useState(() => ({
    view: parseViewState(new URLSearchParams(location.search)),
    location,
  }))

  // Every navigation brings a new location. Ours keep the view, which may already be newer than the URL.
  // Keys cannot tell them apart: entries without history state, such as an edited hash, share the key "default".
  if (store.location !== location) {
    const opened = !isSync(location.state) && location.search !== store.location.search
    setStore(opened
      ? { view: parseViewState(new URLSearchParams(location.search)), location }
      : { ...store, location })
  }

  const search = serializeViewState(store.view).toString()
  useEffect(() => {
    if (search !== new URLSearchParams(location.search).toString()) {
      void navigate({ search: search ? `?${search}` : '' }, { replace: true, state: syncState })
    }
  }, [search, location.search, navigate])

  const update = useCallback((changes: Partial<ViewState>) => {
    setStore((current) => ({ ...current, view: { ...current.view, ...changes } }))
  }, [])

  return [store.view, update] as const
}

/** An absolute link that opens the graph page with this view. */
export function shareUrl(view: ViewState) {
  const search = serializeViewState(view).toString()
  return `${window.location.origin}${window.location.pathname}#/graph${search ? `?${search}` : ''}`
}
