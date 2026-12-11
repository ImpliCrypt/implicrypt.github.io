import { readdir, readFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import Ajv2020 from 'ajv/dist/2020.js'
import type { Concept, Implication, Mechanization, Paper, Result, Separation } from '../src/catalog'
import { doiFromUrl } from '../src/doi.ts'
import { isPaperUrl, resultId, resultIdSuffixes } from '../src/recordRules.ts'
import { dataDirectory, linkFields } from './catalog-files.ts'

const data = dataDirectory(process.argv[2])
const ajv = new Ajv2020({ allErrors: true })
const errors: string[] = []

async function readRecords<T extends Concept | Result>(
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

const [concepts, implications, separations] = await Promise.all([
  readRecords<Concept>('concepts', 'concept'),
  readRecords<Implication>('implications', 'implication'),
  readRecords<Separation>('separations', 'separation'),
])
const conceptIds = new Set([...concepts.values()].map(({ id }) => id))
const implicationIds = new Set([...implications.values()].map(({ id }) => id))
const resultIds = new Set([...implications.values(), ...separations.values()].map(({ id }) => id))
const conceptNames = new Map<string, string>()

// Concepts with the same name would be indistinguishable in the index and on the graph.
for (const [file, concept] of concepts) {
  const name = concept.name.trim().toLowerCase()
  const other = conceptNames.get(name)
  if (other) errors.push(`data/${file} /name — duplicate name "${concept.name}", also used by ${other}`)
  else conceptNames.set(name, `data/${file}`)
}

/**
 * Whether a result has the ID its premises, conclusion, first author and year give. A letter suffix tells it apart
 * from another result with the same ID, so it needs that result.
 */
function checkResultId(file: string, result: Result, separation: boolean) {
  const expected = resultId(result.premises, result.conclusion, result.paper, separation)
  if (!expected || result.id === expected) return
  const suffix = result.id.startsWith(expected) ? result.id.slice(expected.length) : undefined
  if (suffix && resultIdSuffixes.includes(suffix) && resultIds.has(expected)) return
  errors.push(`data/${file} /id — must be "${expected}", from the premises in alphabetical order, the conclusion, the first author's surname and the year`)
}

/** Checks what the schema cannot: IDs across record types, concept references, links and DOIs. */
function checkResult(file: string, result: Result & { mechanization?: Mechanization }, separation: boolean) {
  if (conceptIds.has(result.id)) {
    errors.push(`data/${file} /id — ID "${result.id}" is already used by a concept`)
  }
  checkResultId(file, result, separation)
  if (!conceptIds.has(result.conclusion)) {
    errors.push(`data/${file} /conclusion — unknown concept "${result.conclusion}"`)
  }
  result.premises.forEach((id, index) => {
    if (!conceptIds.has(id)) errors.push(`data/${file} /premises/${index} — unknown concept "${id}"`)
    if (id === result.conclusion) errors.push(`data/${file} /premises/${index} — must differ from the conclusion`)
  })
  for (const [path, url] of linkFields(result)) {
    if (!isPaperUrl(url)) errors.push(`data/${file} ${path} — must be a valid HTTPS URL without credentials`)
  }
  const papers: [string, Paper | undefined][] = [
    ['/paper', result.paper],
    ['/mechanization/paper', result.mechanization?.paper],
  ]
  for (const [path, paper] of papers) {
    const linked = paper && doiFromUrl(paper.url)
    if (linked === null) {
      errors.push(`data/${file} ${path}/url — invalid percent encoding in the DOI link`)
    } else if (paper?.doi && linked && linked.toLowerCase() !== paper.doi.toLowerCase()) {
      errors.push(`data/${file} ${path}/doi — differs from the DOI in the URL "${linked}"`)
    }
  }
}

for (const [file, implication] of implications) checkResult(file, implication, false)
for (const [file, separation] of separations) {
  checkResult(file, separation, true)
  // Links and corrections find a result by its ID alone, so a separation cannot share one with an implication.
  if (implicationIds.has(separation.id)) {
    errors.push(`data/${file} /id — ID "${separation.id}" is already used by an implication`)
  }
}

if (errors.length) {
  console.error(errors.sort().join('\n'))
  process.exitCode = 1
} else {
  console.log(`Validated ${concepts.size} concepts, ${implications.size} implications and ${separations.size} separations.`)
}
