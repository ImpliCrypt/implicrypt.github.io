import { sealSize } from './layout'

/** A filled disc with a check, centered on the origin. It marks results with a machine-checked proof. */
export function Seal({ size = sealSize }: { size?: number }) {
  const r = size / 2
  return (
    <g className="seal">
      <circle r={r} />
      <path d={`M ${-r * 0.42} ${r * 0.02} L ${-r * 0.12} ${r * 0.32} L ${r * 0.45} ${-r * 0.28}`} />
    </g>
  )
}

/** The seal as a standalone inline icon, for the legend and the details panel. */
export function SealIcon() {
  return (
    <svg className="seal-icon" width={sealSize} height={sealSize} viewBox={`${-sealSize / 2} ${-sealSize / 2} ${sealSize} ${sealSize}`}
      aria-hidden="true" focusable="false">
      <Seal />
    </svg>
  )
}
