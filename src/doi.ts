/** The resolved DOI, undefined for other links, or null if the DOI path has invalid percent encoding. */
export function doiFromUrl(url: string): string | undefined | null {
  if (!/^https:\/\/(?:dx\.)?doi\.org\//i.test(url)) return undefined
  try {
    const doi = decodeURIComponent(new URL(url).pathname.slice(1))
    return /^10\.\d{4,9}\/\S+$/.test(doi) ? doi : undefined
  } catch {
    return null
  }
}
