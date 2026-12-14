import type { ReactNode } from 'react'
import type { ConceptKind } from './model'
import { ConceptCard } from './ConceptCard'

// Static replicas of graph elements for the home page. They reuse the graph classes so they match the graph.

/** A sample arrow: plain, dashed for a joint premise, or struck for a separation. */
export function SampleEdge({ dashed, struck, arrow = true }: { dashed?: boolean; struck?: boolean; arrow?: boolean }) {
  return (
    <svg className={`sample-edge${dashed ? ' dashed' : ''}${struck ? ' struck' : ''}`} viewBox="0 0 44 12" width={44} height={12}>
      <path className="sample-edge-line" d={arrow ? 'M1 6 H40' : 'M1 6 H43'} />
      {arrow && <path className="arrow-head" d="M34 1.5 L41 6 L34 10.5" />}
      {struck && <path d="M17.5 11.5 L23.5 0.5" />}
    </svg>
  )
}

export interface JointNode {
  key: string
  kind: ConceptKind
  acronym?: string
  name?: string
}

/** A concept card in a wrapper that sizes it for its place on the page. */
export function StaticNode({ className, kind, acronym, name }: Omit<JointNode, 'key'> & { className: string }) {
  return (
    <div className={className}>
      <ConceptCard kind={kind} acronym={acronym} name={name} />
    </div>
  )
}

/** Two premises joined by an AND node into one conclusion. The curves that join them assume two premises. */
export function JointResult({ premises, conclusion }: { premises: [JointNode, JointNode]; conclusion: JointNode }) {
  return (
    <div className="hero-graph-canvas" aria-hidden="true">
      <div className="hero-premises">
        {premises.map((premise) => <StaticNode className="hero-node" {...premise} key={premise.key} />)}
      </div>
      <span className="hero-join">
        <svg viewBox="0 0 32 160" preserveAspectRatio="none">
          <path d="M0 36 C18 36 14 80 32 80" vectorEffect="non-scaling-stroke" />
          <path d="M0 124 C18 124 14 80 32 80" vectorEffect="non-scaling-stroke" />
        </svg>
      </span>
      <span className="and-node hero-and">AND</span>
      <SampleEdge />
      <div className="hero-conclusion"><StaticNode className="hero-node" {...conclusion} /></div>
    </div>
  )
}

/** A joint result as a figure, with its claim in words and any further caption, such as a citation. */
export function JointResultFigure({ className, premises, conclusion, claim, children }: {
  /** Added to `hero-graph`. */
  className?: string
  premises: [JointNode, JointNode]
  conclusion: JointNode
  claim: ReactNode
  children?: ReactNode
}) {
  return (
    <figure className={className ? `hero-graph ${className}` : 'hero-graph'}>
      <JointResult premises={premises} conclusion={conclusion} />
      <figcaption>
        <span className="hero-graph-claim">{claim}</span>
        {children}
      </figcaption>
    </figure>
  )
}
