/** The DOI that a doi.org link resolves, or undefined for other links. */
export function doiFromUrl(url: string): string | undefined {
  const match = /^https:\/\/(?:dx\.)?doi\.org\/(10\.\d{4,9}\/\S+)$/i.exec(url)
  return match ? decodeURIComponent(match[1]) : undefined
}
