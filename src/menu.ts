import type { KeyboardEvent } from 'react'

// The Display and Export menus are `<details>` elements. These helpers close them like a menu should.

/** Closes a menu and returns focus to its summary, so keyboard users keep their place. */
export function closeMenu(menu: HTMLDetailsElement) {
  menu.open = false
  menu.querySelector('summary')?.focus()
}

/** Closes an open menu when the reader presses Escape inside it. */
export function closeMenuOnEscape(event: KeyboardEvent<HTMLDetailsElement>) {
  if (event.key === 'Escape' && event.currentTarget.open) {
    event.stopPropagation()
    closeMenu(event.currentTarget)
  }
}
