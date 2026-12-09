import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Implication } from '../src/catalog'

/** The catalog directory given on the command line, which lets the tests check fixtures, or else `data/`. */
export function dataDirectory(argument: string | undefined): string {
  return argument ? resolve(argument) : fileURLToPath(new URL('../data/', import.meta.url))
}

/** The paper and proof links of an implication record, each with the JSON path of its field. */
export function linkFields(implication: Implication): [path: string, url: string][] {
  const fields: [string, string | undefined][] = [
    ['/paper/url', implication.paper.url],
    ['/mechanization/paper/url', implication.mechanization?.paper.url],
    ['/mechanization/artifact', implication.mechanization?.artifact],
  ]
  return fields.filter((field): field is [string, string] => field[1] !== undefined)
}
