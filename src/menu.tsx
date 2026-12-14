import { useEffect, useRef } from 'react'
import type { KeyboardEvent, ReactNode, SyntheticEvent } from 'react'
import { ChevronDown } from 'lucide-react'

// The Display and Export menus are `<details>` elements. These helpers close them like a menu should.

/** Closes a menu and returns focus to its summary, so keyboard users keep their place. */
export function closeMenu(menu: HTMLDetailsElement) {
  menu.open = false
  menu.querySelector('summary')?.focus()
}

/** Closes the open menu that contains an element, such as a menu item whose action is done. */
export function closeEnclosingMenu(element: Element) {
  const menu = element.closest('details')
  if (menu?.open) closeMenu(menu)
}

/** Closes an open menu when the reader presses Escape inside it. */
export function closeMenuOnEscape(event: KeyboardEvent<HTMLDetailsElement>) {
  if (event.key === 'Escape' && event.currentTarget.open) {
    event.stopPropagation()
    closeMenu(event.currentTarget)
  }
}

/**
 * A menu in the graph bar: a summary with an icon, a label that narrow screens hide and a chevron, over a popover.
 * It closes on Escape and when the reader presses anywhere outside it.
 */
export function DetailsMenu({ icon, label, className, popoverClassName, onToggle, children }: {
  icon: ReactNode
  label: string
  /** Added to `view-menu`. */
  className?: string
  /** Added to `view-popover`. */
  popoverClassName: string
  onToggle?: (event: SyntheticEvent<HTMLDetailsElement>) => void
  children: ReactNode
}) {
  const menu = useRef<HTMLDetailsElement>(null)

  useEffect(() => {
    function dismiss(event: PointerEvent) {
      const current = menu.current
      if (current?.open && event.target instanceof Node && !current.contains(event.target)) current.open = false
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [])

  return (
    <details className={className ? `view-menu ${className}` : 'view-menu'} ref={menu} onKeyDown={closeMenuOnEscape}
      onToggle={onToggle}>
      <summary className="view-toggle">
        {icon} <span className="menu-label">{label}</span> <ChevronDown size={16} aria-hidden="true" />
      </summary>
      <div className={`view-popover ${popoverClassName}`}>{children}</div>
    </details>
  )
}
