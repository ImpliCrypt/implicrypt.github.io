import type { HTMLAttributes, ReactNode } from 'react'
import type { ConceptKind } from './model'

export function KindMark({ kind }: { kind: ConceptKind }) {
  return <span aria-hidden="true" className={`kind-mark ${kind}`} />
}

/**
 * A concept box as the graph draws it: the kind mark, the acronym or kind, and the name. The home page reuses
 * it for its static samples, so this module must not import React Flow.
 */
export function ConceptCard({ kind, acronym, name, context = false, selected = false, children, ...attributes }: {
  kind: ConceptKind
  acronym?: string
  /** Left out by the compact samples on the home page. */
  name?: string
  /** Whether the concept is shown only as an additional premise of a result. */
  context?: boolean
  selected?: boolean
  children?: ReactNode
} & Omit<HTMLAttributes<HTMLDivElement>, 'className'>) {
  return (
    <div className={`concept-node ${kind}${selected ? ' is-selected' : ''}${context ? ' is-context' : ''}`} {...attributes}>
      {children}
      <div className="node-meta">
        <KindMark kind={kind} />
        {acronym && <span className="node-acronym">{acronym}</span>}
        {!acronym && !context && <span className="node-kind">{kind}</span>}
        {context && <span className="node-kind">Also required</span>}
      </div>
      {name && <span className="node-name">{name}</span>}
    </div>
  )
}
