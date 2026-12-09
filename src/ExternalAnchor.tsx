import type { ReactNode } from 'react'
import { ExternalLink } from 'lucide-react'

/**
 * A link that opens in a new tab, announced as such to screen readers and marked with an icon unless `icon` is
 * false, as in lists of many links.
 */
export function ExternalAnchor({ href, className, icon = true, iconSize = 14, children }: {
  href: string
  className?: string
  icon?: boolean
  iconSize?: number
  children: ReactNode
}) {
  return (
    <a href={href} className={className} target="_blank" rel="noopener noreferrer">
      {children}
      {icon && <ExternalLink size={iconSize} aria-hidden="true" />}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  )
}
