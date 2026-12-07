import { useEffect, useState } from 'react'

export type ThemePreference = 'system' | 'light' | 'dark'

// Keep in sync with the inline script in index.html and about.html.
const storageKey = 'cryptoatlas-theme'
const darkQuery = '(prefers-color-scheme: dark)'
const themeColors = { light: '#f9f9f0', dark: '#0e140c' }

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
    ? window.matchMedia(darkQuery).matches ? 'dark' : 'light'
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

    const media = window.matchMedia(darkQuery)
    const update = () => applyTheme('system')
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [preference])

  return [preference, setPreference] as const
}
