import { useEffect, useRef, useState } from 'react'
import type { MouseEvent, ReactNode, Ref } from 'react'
import { Check, ChevronDown, Copy, FileCode, FileDown, FileImage, Link2, Share2 } from 'lucide-react'
import { referenceCount, viewBibtex } from './bibtex'
import type { Result } from './catalog'
import { exportName } from './exportStyle'
import type { Layout } from './layout'
import { closeMenu, closeMenuOnEscape } from './menu'

/** Saves text as a file through a temporary link. */
export function downloadText(filename: string, type: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  // Some browsers read the object URL after the click returns.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

type CopyStatus = 'idle' | 'copied' | 'failed'

/** A button that copies text and confirms it in its label and to screen readers. */
export function CopyButton({ text, children, copiedLabel = 'Copied', className, disabled }: {
  text: () => string
  children: ReactNode
  copiedLabel?: string
  className?: string
  disabled?: boolean
}) {
  const [status, setStatus] = useState<CopyStatus>('idle')
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  async function copy() {
    clearTimeout(timer.current)
    try {
      await navigator.clipboard.writeText(text())
      setStatus('copied')
    } catch {
      setStatus('failed')
    }
    timer.current = setTimeout(() => setStatus('idle'), 2400)
  }

  return (
    <>
      <button type="button" className={className} disabled={disabled} onClick={() => void copy()}>
        {status === 'copied' ? <><Check size={16} aria-hidden="true" /> {copiedLabel}</> : children}
      </button>
      <span className="sr-only" role="status">
        {status === 'copied' ? copiedLabel : status === 'failed' ? 'Could not copy. Your browser blocked the clipboard.' : ''}
      </span>
    </>
  )
}

interface Props {
  menuRef: Ref<HTMLDetailsElement>
  layout: Layout
  layoutReady: boolean
  /** The implications and separations in the view. */
  results: Result[]
  edgeLabels: boolean
  focusId?: string
  shareUrl: string
}

export function ExportMenu({ menuRef, layout, layoutReady, results, edgeLabels, focusId, shareUrl }: Props) {
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState('')
  const name = exportName(focusId)
  const figureReady = layout.nodes.length > 0 && layoutReady
  const references = referenceCount(results)

  /** Closes the menu once a file is saved: the action is done. */
  function close(event: MouseEvent<HTMLButtonElement>) {
    const menu = event.currentTarget.closest('details')
    if (menu) closeMenu(menu)
  }

  // The exporters load on first use, so they do not add to the graph page.
  async function exportFigure(event: MouseEvent<HTMLButtonElement>, format: 'svg' | 'tikz') {
    if (exporting) return
    const menu = event.currentTarget.closest('details')
    setExporting(true)
    setExportError('')
    try {
      const options = { edgeLabels, shareUrl }
      if (format === 'svg') {
        const { layoutToSvg } = await import('./exportSvg')
        downloadText(`${name}.svg`, 'image/svg+xml', layoutToSvg(layout, options))
      } else {
        const { layoutToTikz } = await import('./exportTikz')
        downloadText(`${name}.tex`, 'application/x-tex', layoutToTikz(layout, options))
      }
      if (menu?.open) closeMenu(menu)
    } catch {
      setExportError(`Could not download the ${format === 'svg' ? 'SVG' : 'TikZ'} figure. Reload the page and try again.`)
    } finally {
      setExporting(false)
    }
  }

  return (
    <details className="view-menu export-menu" ref={menuRef} onKeyDown={closeMenuOnEscape}
      onToggle={(event) => { if (!event.currentTarget.open) setExportError('') }}>
      <summary className="view-toggle">
        <Share2 size={16} aria-hidden="true" /> <span className="menu-label">Export</span> <ChevronDown size={16} aria-hidden="true" />
      </summary>
      <div className="view-popover menu-popover">
        <div role="group" aria-labelledby="export-share">
          <p className="menu-heading" id="export-share">Share</p>
          <CopyButton className="menu-item" text={() => shareUrl} copiedLabel="Link copied">
            <Link2 size={16} aria-hidden="true" /> Copy link to this view
          </CopyButton>
        </div>
        <div role="group" aria-labelledby="export-cite">
          <p className="menu-heading" id="export-cite">Cite</p>
          <CopyButton className="menu-item" text={() => viewBibtex(results, shareUrl)} copiedLabel="BibTeX copied"
            disabled={!references}>
            <Copy size={16} aria-hidden="true" /> Copy BibTeX{' '}
            <small>{references} {references === 1 ? 'reference' : 'references'}</small>
          </CopyButton>
          <button type="button" className="menu-item" disabled={!references}
            onClick={(event) => {
              close(event)
              downloadText(`${name}.bib`, 'application/x-bibtex', viewBibtex(results, shareUrl))
            }}>
            <FileDown size={16} aria-hidden="true" /> Download .bib
          </button>
        </div>
        <div role="group" aria-labelledby="export-figure">
          <p className="menu-heading" id="export-figure">Figure</p>
          <button type="button" className="menu-item" disabled={!figureReady} aria-disabled={exporting || undefined}
            onClick={(event) => void exportFigure(event, 'svg')}>
            <FileImage size={16} aria-hidden="true" /> Download SVG
          </button>
          <button type="button" className="menu-item" disabled={!figureReady} aria-disabled={exporting || undefined}
            onClick={(event) => void exportFigure(event, 'tikz')}>
            <FileCode size={16} aria-hidden="true" /> Download TikZ
          </button>
          {exportError && <p role="alert">{exportError}</p>}
        </div>
      </div>
    </details>
  )
}
