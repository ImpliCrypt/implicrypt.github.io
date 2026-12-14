import { Monitor, Moon, Sun } from 'lucide-react'
import { Link } from 'react-router'
import type { LucideIcon } from 'lucide-react'
import { repositoryUrl } from './repository'
import { useThemePreference } from './theme'
import type { ThemePreference } from './theme'

const themeOptions: { value: ThemePreference; label: string; Icon: LucideIcon }[] = [
  { value: 'system', label: 'System theme', Icon: Monitor },
  { value: 'light', label: 'Light theme', Icon: Sun },
  { value: 'dark', label: 'Dark theme', Icon: Moon },
]

function ThemeToggle() {
  const [preference, setPreference] = useThemePreference()

  return (
    <div className="theme-toggle" role="group" aria-label="Color theme">
      {themeOptions.map(({ value, label, Icon }) => (
        <button key={value} type="button" aria-label={label} title={label} aria-pressed={preference === value}
          onClick={() => setPreference(value)}>
          <Icon size={16} aria-hidden="true" />
        </button>
      ))}
    </div>
  )
}

// Same drawing as public/favicon.svg, inlined so its colors follow the site theme toggle.
function LogoMark() {
  return (
    <svg className="logo-mark" viewBox="0 0 64 64" width={26} height={26} aria-hidden="true" focusable="false">
      <rect className="logo-tile" width="64" height="64" rx="20" />
      <circle className="logo-assumption" cx="19" cy="19" r="10" />
      <path className="logo-arrow" d="M26 26l8.5 8.5" strokeWidth="3.5" strokeLinecap="round" />
      <path className="logo-arrow" d="M30 37.5l9.5 2-2-9.5z" strokeWidth="2" strokeLinejoin="round" />
      <circle className="logo-primitive" cx="46" cy="46" r="9" />
    </svg>
  )
}

/** The pages the header links to. */
export type SitePage = 'home' | 'graph' | 'suggest' | 'about'

export function SiteHeader({ current }: { current: SitePage }) {
  return (
    <header className="site-header" data-page={current}>
      <div className="header-inner">
        <Link className="wordmark" to="/" aria-current={current === 'home' ? 'page' : undefined}>
          <LogoMark />
          <span className="wordmark-text">ImpliCrypt</span>
        </Link>
        <nav className="site-nav" aria-label="Site">
          <Link className="header-link" to="/about" aria-current={current === 'about' ? 'page' : undefined}>About</Link>
          <a className="header-link repo-link" href={repositoryUrl} target="_blank" rel="noreferrer">
            <svg viewBox="0 0 16 16" width={18} height={18} aria-hidden="true" focusable="false">
              <path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
            </svg>
            <span className="repo-label">GitHub</span>
            <span className="sr-only"> repository (opens in a new tab)</span>
          </a>
          <ThemeToggle />
        </nav>
      </div>
    </header>
  )
}
