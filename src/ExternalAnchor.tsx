import type { ReactNode } from 'react'
import { ExternalLink } from 'lucide-react'

/** A link that opens in a new tab, marked with an icon and announced as such to screen readers. */
export function ExternalAnchor({ href, className, iconSize = 14, children }: {
  href: string
  className?: string
  iconSize?: number
  children: ReactNode
}) {
  return (
    <a href={href} className={className} target="_blank" rel="noopener noreferrer">
      {children}
      <ExternalLink size={iconSize} aria-hidden="true" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  )
}
