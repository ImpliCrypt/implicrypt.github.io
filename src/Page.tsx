// The frame the home, About and Suggest a result pages share. The graph page uses only `useDocumentTitle`, since its
// skip link leads to the canvas.
import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { InPageLink } from './InPageLink'
import { SiteHeader } from './SiteHeader'
import type { SitePage } from './SiteHeader'

/** Names the page in the browser tab, such as `About · ImpliCrypt`, while it is shown. Without a title, it keeps the default. */
export function useDocumentTitle(title?: string) {
  useEffect(() => {
    if (title === undefined) return
    const previous = document.title
    document.title = `${title} · ImpliCrypt`
    return () => { document.title = previous }
  }, [title])
}

/** A page with a skip link, the site header and a main region that the skip link focuses. */
export function PageShell({ current, title, contentId, className, children }: {
  current: SitePage
  title?: string
  /** The ID of the main region, the target of the skip link. */
  contentId: string
  className: string
  children: ReactNode
}) {
  useDocumentTitle(title)
  return (
    <div className="app">
      <InPageLink className="skip-link" target={contentId}>Skip to content</InPageLink>
      <SiteHeader current={current} />

      <main className={className} id={contentId} tabIndex={-1}>
        {children}
      </main>
    </div>
  )
}
