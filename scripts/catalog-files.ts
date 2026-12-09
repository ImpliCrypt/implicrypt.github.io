import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Mechanization, Paper } from '../src/catalog'

/** The catalog directory given on the command line, which lets the tests check fixtures, or else `data/`. */
export function dataDirectory(argument: string | undefined): string {
  return argument ? resolve(argument) : fileURLToPath(new URL('../data/', import.meta.url))
}

/** The directories of the records that cite papers: implications and separations. */
export const resultDirectories = ['implications', 'separations'] as const

/** The paper and proof links of an implication or separation record, each with the JSON path of its field. */
export function linkFields(record: { paper: Paper; mechanization?: Mechanization }): [path: string, url: string][] {
  const fields: [string, string | undefined][] = [
    ['/paper/url', record.paper.url],
    ['/mechanization/paper/url', record.mechanization?.paper.url],
    ['/mechanization/artifact', record.mechanization?.artifact],
  ]
  return fields.filter((field): field is [string, string] => field[1] !== undefined)
}
