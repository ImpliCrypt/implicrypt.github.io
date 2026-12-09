import { readdir, readFile } from 'node:fs/promises'
import { basename, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import Ajv2020 from 'ajv/dist/2020.js'
import type { Concept, Implication, Paper } from '../src/catalog'
import { doiFromUrl } from '../src/doi.ts'

// An optional directory argument lets the tests validate fixture catalogs.
const data = process.argv[2] ? resolve(process.argv[2]) : fileURLToPath(new URL('../data/', import.meta.url))
const ajv = new Ajv2020({ allErrors: true })
const errors: string[] = []

async function readRecords<T extends Concept | Implication>(
  directory: string,
  schemaName: string,
): Promise<Map<string, T>> {
  const schema = JSON.parse(await readFile(join(data, 'schema', `${schemaName}.schema.json`), 'utf8'))
  const validate = ajv.compile<T>(schema)
  const records = new Map<string, T>()
  const seenIds = new Set<string>()

  const entries = await readdir(join(data, directory), { withFileTypes: true })
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (!entry.name.endsWith('.json')) continue
    const file = `${directory}/${entry.name}`
    if (!entry.isFile()) {
      errors.push(`data/${file} — each record must be a regular JSON file`)
      continue
    }

    let record: unknown
    try {
      record = JSON.parse(await readFile(join(data, file), 'utf8'))
    } catch (error) {
      errors.push(`data/${file} — ${(error as Error).message}`)
      continue
    }

    if (!validate(record)) {
      for (const error of validate.errors ?? []) {
        // A failed if/then/else also reports the branch it failed. The branch's own error explains it.
        if (error.keyword === 'if') continue
        const field = error.params.missingProperty ?? error.params.additionalProperty
        const path = field ? `${error.instancePath}/${field}` : error.instancePath || '/'
        const message = error.keyword === 'false schema' ? 'must NOT be present' : error.message
        errors.push(`data/${file} ${path} — ${message}`)
      }
      continue
    }

    if (record.id !== basename(entry.name, '.json')) {
      errors.push(`data/${file} /id — must match the filename`)
    }
    if (seenIds.has(record.id)) {
      errors.push(`data/${file} /id — duplicate ID "${record.id}"`)
    }
    seenIds.add(record.id)
    records.set(file, record)
  }

  return records
}

function isPaperUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && url.hostname !== '' && !url.username && !url.password
  } catch {
    return false
  }
}

const [concepts, implications] = await Promise.all([
  readRecords<Concept>('concepts', 'concept'),
  readRecords<Implication>('implications', 'implication'),
])
const conceptIds = new Set([...concepts.values()].map(({ id }) => id))
const conceptNames = new Map<string, string>()

// Concepts with the same name would be indistinguishable in the index and on the graph.
for (const [file, concept] of concepts) {
  const name = concept.name.trim().toLowerCase()
  const other = conceptNames.get(name)
  if (other) errors.push(`data/${file} /name — duplicate name "${concept.name}", also used by ${other}`)
  else conceptNames.set(name, `data/${file}`)
}

for (const [file, implication] of implications) {
  if (conceptIds.has(implication.id)) {
    errors.push(`data/${file} /id — ID "${implication.id}" is already used by a concept`)
  }
  if (!conceptIds.has(implication.conclusion)) {
    errors.push(`data/${file} /conclusion — unknown concept "${implication.conclusion}"`)
  }
  implication.premises.forEach((id, index) => {
    if (!conceptIds.has(id)) errors.push(`data/${file} /premises/${index} — unknown concept "${id}"`)
    if (id === implication.conclusion) errors.push(`data/${file} /premises/${index} — must differ from the conclusion`)
  })
  const urls: [string, string | undefined][] = [
    ['/paper/url', implication.paper.url],
    ['/mechanization/paper/url', implication.mechanization?.paper.url],
    ['/mechanization/artifact', implication.mechanization?.artifact],
  ]
  for (const [path, url] of urls) {
    if (url !== undefined && !isPaperUrl(url)) {
      errors.push(`data/${file} ${path} — must be a valid HTTPS URL without credentials`)
    }
  }
  const papers: [string, Paper | undefined][] = [
    ['/paper', implication.paper],
    ['/mechanization/paper', implication.mechanization?.paper],
  ]
  for (const [path, paper] of papers) {
    const linked = paper && doiFromUrl(paper.url)
    if (paper?.doi && linked && linked.toLowerCase() !== paper.doi.toLowerCase()) {
      errors.push(`data/${file} ${path}/doi — differs from the DOI in the URL "${linked}"`)
    }
  }
}

if (errors.length) {
  console.error(errors.sort().join('\n'))
  process.exitCode = 1
} else {
  console.log(`Validated ${concepts.size} concepts and ${implications.size} implications.`)
}
