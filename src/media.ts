// Media queries read by the graph page, the canvas and the theme.

/** Whether a media query matches now. */
export function mediaMatches(query: string) {
  return window.matchMedia(query).matches
}

/** Calls `update` whenever a media query starts or stops matching, and returns the function that stops it. */
export function subscribeMedia(query: string, update: () => void) {
  const media = window.matchMedia(query)
  media.addEventListener('change', update)
  return () => media.removeEventListener('change', update)
}
