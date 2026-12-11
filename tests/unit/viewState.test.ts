import { describe, expect, it } from 'vitest'
import { defaultViewState, parseViewState, serializeViewState } from '../../src/viewState'
import type { ViewState } from '../../src/viewState'

const parse = (search: string) => parseViewState(new URLSearchParams(search))
const serialize = (changes: Partial<ViewState>) => serializeViewState({ ...defaultViewState, ...changes }).toString()

describe('view state in the URL', () => {
  it('keeps the default view out of the URL', () => {
    expect(serialize({})).toBe('')
    expect(parse('')).toEqual(defaultViewState)
  })

  it('reads a focused view with direction and depth', () => {
    expect(parse('focus=owf&dir=outgoing&depth=2')).toMatchObject({
      focusId: 'owf', mode: 'focus', direction: 'outgoing', depth: 2, selection: null,
    })
  })

  it('round-trips every setting', () => {
    const view: ViewState = {
      focusId: 'owf',
      mode: 'focus',
      kinds: new Set(['primitive']),
      direction: 'incoming',
      depth: 3,
      randomOracle: false,
      quantumBroken: false,
      separations: false,
      edgeLabels: true,
      orientation: 'TB',
      selection: { type: 'result', id: 'ddh-and-uowhf-to-ind-cca2-pke-cramer-1998' },
    }
    const search = serializeViewState(view).toString()
    expect(search).toBe(
      'focus=owf&result=ddh-and-uowhf-to-ind-cca2-pke-cramer-1998&dir=incoming&depth=3&show=primitive&rom=0&quantum=0&sep=0&labels=1&layout=tb',
    )
    expect(parse(search)).toEqual(view)
  })

  it('round-trips a selected separation', () => {
    const selection = { type: 'separation', id: 'owf-not-to-crhf-simon-1998' } as const
    expect(serialize({ selection })).toBe('separation=owf-not-to-crhf-simon-1998')
    expect(parse('separation=owf-not-to-crhf-simon-1998')).toEqual({ ...defaultViewState, selection })
    // A separation ID is not an implication ID, and the other way round.
    expect(parse('result=owf-not-to-crhf-simon-1998').selection).toBeNull()
    expect(parse('separation=owf-to-prg-hastad-1999').selection).toBeNull()
  })

  it('uses a selected concept as the focus concept without entering Focus', () => {
    expect(parse('concept=prg')).toMatchObject({ focusId: 'prg', mode: 'all', selection: { type: 'concept', id: 'prg' } })
    expect(serialize({ focusId: 'prg', selection: { type: 'concept', id: 'prg' } })).toBe('concept=prg')
  })

  it('remembers the last visible concept alongside a selected result in the full graph', () => {
    const view = { ...defaultViewState, focusId: 'owf', selection: { type: 'result' as const, id: 'owf-to-prg-hastad-1999' } }
    expect(parse(serialize(view))).toEqual(view)
    const otherSelection = { ...view, selection: { type: 'concept' as const, id: 'prg' } }
    expect(parse(serialize(otherSelection))).toEqual(otherSelection)
    expect(parse('lastConcept=missing')).toEqual(defaultViewState)
    expect(parse('lastConcept=ddh&quantum=0').focusId).toBeUndefined()
    expect(parse('lastConcept=owf&show=assumption').focusId).toBeUndefined()
  })

  it('records hidden concept types, including none', () => {
    expect(parse('show=assumption').kinds).toEqual(new Set(['assumption']))
    expect(parse('show=none').kinds).toEqual(new Set())
    expect(serialize({ kinds: new Set() })).toBe('show=none')
  })

  it('ignores unknown IDs and invalid values', () => {
    expect(parse('focus=nope&concept=missing&result=unknown&separation=none&dir=sideways&depth=7&show=all&rom=yes&quantum=no&sep=no&labels=on&layout=xy'))
      .toEqual(defaultViewState)
  })
})
