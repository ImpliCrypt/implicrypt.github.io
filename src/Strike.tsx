import { strikeEnds } from './layout'
import type { RoutePoint } from './layout'

/** The bar across a separation arrow, as in ↛, centered on a point of its route and tilted against it. */
export function Strike({ point }: { point: RoutePoint }) {
  const [start, end] = strikeEnds(point)
  return <path className="edge-strike" d={`M ${start.x} ${start.y} L ${end.x} ${end.y}`} />
}

/** A struck arrow as a standalone inline icon, for the legend and the details panel. */
export function StrikeIcon() {
  return (
    <svg className="strike-icon" width={24} height={14} viewBox="0 0 24 14" aria-hidden="true" focusable="false">
      <path className="strike-icon-line" d="M1 7 H21" />
      <path d="M16.5 2.5 L21.5 7 L16.5 11.5" />
      <path d="M8.5 12.5 L13.5 1.5" />
    </svg>
  )
}
