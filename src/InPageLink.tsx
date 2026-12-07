import type { MouseEvent, ReactNode } from 'react'

// The router owns the URL hash, so in-page links move focus and scroll themselves
// instead of navigating to `#id`. The target must be focusable (tabIndex 0 or -1).
export function InPageLink({ target, className, children }: { target: string; className?: string; children: ReactNode }) {
  function jump(event: MouseEvent<HTMLAnchorElement>) {
    const element = document.getElementById(target)
    if (!element) return
    event.preventDefault()
    element.scrollIntoView({ block: 'start' })
    element.focus({ preventScroll: true })
  }

  return <a className={className} href={`#${target}`} onClick={jump}>{children}</a>
}
