import { useState } from 'react'
import type { MouseEvent } from 'react'
import { Copy, FileCode, FileDown, FileImage, Link2, Share2 } from 'lucide-react'
import { referenceCount, viewBibtex } from './bibtex'
import type { Result } from './catalog'
import { CopyButton, downloadText } from './clipboard'
import { exportName } from './exportStyle'
import type { Layout } from './layout'
import { closeEnclosingMenu, DetailsMenu } from './menu'

interface Props {
  layout: Layout
  layoutReady: boolean
  /** The implications and separations in the view. */
  results: Result[]
  edgeLabels: boolean
  focusId?: string
  shareUrl: string
}

export function ExportMenu({ layout, layoutReady, results, edgeLabels, focusId, shareUrl }: Props) {
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState('')
  const name = exportName(focusId)
  const figureReady = layout.nodes.length > 0 && layoutReady
  const references = referenceCount(results)

  // The exporters load on first use, so they do not add to the graph page.
  async function exportFigure(event: MouseEvent<HTMLButtonElement>, format: 'svg' | 'tikz') {
    if (exporting) return
    const button = event.currentTarget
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
      closeEnclosingMenu(button)
    } catch {
      setExportError(`Could not download the ${format === 'svg' ? 'SVG' : 'TikZ'} figure. Reload the page and try again.`)
    } finally {
      setExporting(false)
    }
  }

  return (
    <DetailsMenu icon={<Share2 size={16} aria-hidden="true" />} label="Export" className="export-menu"
      popoverClassName="menu-popover" onToggle={(event) => { if (!event.currentTarget.open) setExportError('') }}>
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
            // The file is saved, so the menu's work is done.
            closeEnclosingMenu(event.currentTarget)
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
    </DetailsMenu>
  )
}
