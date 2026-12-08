import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { Plugin } from 'vite'

export const licensesFileName = 'third-party-licenses.txt'

interface BundledPackage {
  name: string
  version: string
  license: string
  source?: string
  text?: string
}

const marker = '/node_modules/'

/** The directory of the npm package that contains a bundled file, if any. Relative paths start at `root`. */
export function packageDirectory(source: string, root: string) {
  const path = resolve(root, source.replace(/^\0/, '').replace(/[?#].*$/, '')).replaceAll('\\', '/')
  const index = path.lastIndexOf(marker)
  if (index === -1) return
  const segments = path.slice(index + marker.length).split('/')
  const length = segments[0].startsWith('@') ? 2 : 1
  if (segments.length <= length) return
  return path.slice(0, index + marker.length) + segments.slice(0, length).join('/')
}

function sourceUrl(repository: unknown) {
  const url = typeof repository === 'string' ? repository : (repository as { url?: string } | undefined)?.url
  if (!url) return
  if (/^[\w.-]+\/[\w.-]+$/.test(url)) return `https://github.com/${url}`
  return url.replace(/^git\+/, '').replace(/^git:\/\//, 'https://').replace(/\.git$/, '')
}

function readPackage(directory: string): BundledPackage {
  const manifest = JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8'))
  const licenseFile = readdirSync(directory).find((file) => /^(licen[cs]e|copying)(\.\w+)?$/i.test(file))
  return {
    name: manifest.name,
    version: manifest.version,
    license: typeof manifest.license === 'string' ? manifest.license : 'See the license text',
    source: sourceUrl(manifest.repository),
    text: licenseFile && readFileSync(join(directory, licenseFile), 'utf8').trim(),
  }
}

/** Lists every npm package among the bundled files with its license text. */
export function licenseReport(sources: Iterable<string>, root: string) {
  const directories = new Set<string>()
  for (const id of sources) {
    const directory = packageDirectory(id, root)
    if (directory) directories.add(directory)
  }

  const packages = new Map<string, BundledPackage>()
  for (const directory of directories) {
    const bundled = readPackage(directory)
    packages.set(`${bundled.name}@${bundled.version}`, bundled)
  }

  const sections = [...packages.values()]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(({ name, version, license, source, text }) => [
      `${name} ${version}`,
      `License: ${license}`,
      ...(source ? [`Source: ${source}`] : []),
      '',
      text ?? 'No license file is included in the package. See its source repository.',
    ].join('\n'))

  return [
    'CryptoAtlas is released under the MIT License. The built site bundles the third-party',
    'packages below, unmodified, under their own licenses. The source code of each package is',
    'available from the repository listed with it.',
    '',
    ...sections.flatMap((section) => ['='.repeat(80), '', section, '']),
  ].join('\n')
}

/** Writes the licenses of every bundled npm package to the build output. */
export function thirdPartyLicenses(): Plugin {
  let root = process.cwd()
  return {
    name: 'cryptoatlas:third-party-licenses',
    apply: 'build',
    configResolved(config) {
      root = config.root
    },
    generateBundle(_, bundle) {
      // Chunks list their modules. Assets such as fonts referenced from CSS list the files they came from.
      const sources = Object.values(bundle).flatMap((output) =>
        output.type === 'chunk' ? output.moduleIds : output.originalFileNames)
      this.emitFile({ type: 'asset', fileName: licensesFileName, source: licenseReport(sources, root) })
    },
  }
}
