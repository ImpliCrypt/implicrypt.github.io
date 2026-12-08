// @vitest-environment node
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { licenseReport, packageDirectory } from '../../scripts/third-party-licenses'

const root = fileURLToPath(new URL('../../', import.meta.url))

describe('third-party licenses', () => {
  it('finds the package of a bundled file', () => {
    expect(packageDirectory('/app/node_modules/react/index.js', root)).toBe('/app/node_modules/react')
    expect(packageDirectory('/app/node_modules/@xyflow/react/dist/esm/index.js?v=1', root))
      .toBe('/app/node_modules/@xyflow/react')
    expect(packageDirectory('/app/node_modules/a/node_modules/b/index.js', root)).toBe('/app/node_modules/a/node_modules/b')
    expect(packageDirectory('node_modules/@fontsource/lato/files/lato.woff2', root))
      .toBe(`${root}node_modules/@fontsource/lato`)
    expect(packageDirectory('/app/src/layout.ts', root)).toBeUndefined()
    expect(packageDirectory('\0vite/preload-helper.js', root)).toBeUndefined()
  })

  it('lists each bundled package once with its license, source and license text', () => {
    const report = licenseReport([
      `${root}node_modules/elkjs/lib/elk.bundled.js`,
      `${root}node_modules/react/index.js`,
      `${root}node_modules/react/cjs/react.production.js`,
      'node_modules/@fontsource-variable/fraunces/files/fraunces-latin-full-italic.woff2',
      `${root}src/layout.ts`,
    ], root)

    expect(report).toMatch(/^CryptoAtlas is released under the MIT License\./)
    expect(report).toContain('elkjs ')
    expect(report).toContain('License: EPL-2.0 OR GPL-3.0-or-later\nSource: https://github.com/kieler/elkjs\n')
    expect(report).toContain('Eclipse Public License - v 2.0')
    expect(report).toContain('License: OFL-1.1')
    expect(report.match(/^react \d/gm)).toHaveLength(1)
    expect(report).not.toContain('src/layout.ts')
  })
})
