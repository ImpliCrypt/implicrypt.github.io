import { useEffect, useState } from 'react'
import { mediaMatches, subscribeMedia } from './media'

export type ThemePreference = 'system' | 'light' | 'dark'

// Keep in sync with the inline script in index.html.
const storageKey = 'implicrypt-theme'
const darkQuery = '(prefers-color-scheme: dark)'
const themeColors = { light: '#f9f9f0', dark: '#111210' }

function storedPreference(): ThemePreference {
  try {
    const value = localStorage.getItem(storageKey)
    if (value === 'light' || value === 'dark') return value
  } catch {
    // Storage can be unavailable, for example in some private browsing modes.
  }
  return 'system'
}

function applyTheme(preference: ThemePreference) {
  const theme = preference === 'system'
    ? mediaMatches(darkQuery) ? 'dark' : 'light'
    : preference
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', themeColors[theme])
}

export function useThemePreference() {
  const [preference, setPreference] = useState(storedPreference)

  useEffect(() => {
    applyTheme(preference)
    try {
      if (preference === 'system') localStorage.removeItem(storageKey)
      else localStorage.setItem(storageKey, preference)
    } catch {
      // Ignore storage errors; the theme still applies for this page view.
    }
    if (preference !== 'system') return
    return subscribeMedia(darkQuery, () => applyTheme('system'))
  }, [preference])

  return [preference, setPreference] as const
}
