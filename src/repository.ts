// The GitHub repository of the site. The Vite config reads it too, so this module must not import React.

/** The repository as `owner/name`. */
export const repository = 'ImpliCrypt/implicrypt.github.io'

export const repositoryUrl = `https://github.com/${repository}`

/** The page of a file on the main branch, such as `CONTRIBUTING.md`. */
export function repositoryFileUrl(path: string) {
  return `${repositoryUrl}/blob/main/${path}`
}

export const contributionGuideUrl = repositoryFileUrl('CONTRIBUTING.md')
export const licenseUrl = repositoryFileUrl('LICENSE')
