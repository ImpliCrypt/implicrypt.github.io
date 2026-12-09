// Modules that Vite plugins in `scripts/` generate at build time.

declare module 'virtual:contributors' {
  /** Written by `scripts/contributors.ts`. Null when GitHub could not be reached. */
  const summary: import('./Contributors').ContributorSummary | null
  export default summary
}
