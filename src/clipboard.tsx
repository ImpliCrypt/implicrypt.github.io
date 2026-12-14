// Copying text to the clipboard and saving it as a file, for the Export menu, the details panel and the Suggest a
// result form.
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Check } from 'lucide-react'

/** Copies text to the clipboard. False when the browser blocks the clipboard. */
export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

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
    setStatus(await copyText(text()) ? 'copied' : 'failed')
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
