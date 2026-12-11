import { useEffect, useMemo, useRef, useState } from 'react'
import type { FocusEvent, KeyboardEvent } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { conceptById, conceptKinds, concepts, kindLabel } from './catalog'
import { conceptMatches, conceptOption, namesConcept } from './conceptSearch'

/**
 * A text field that filters the catalog's concepts as the user types, following the ARIA combobox pattern with a
 * list popup. Its value is a concept ID, or `''` before one is chosen, so only existing concepts can be picked.
 */
export function ConceptCombobox({ id, value, onChange, onBlur, ...aria }: {
  id: string
  value: string
  onChange: (id: string) => void
  onBlur: (event: FocusEvent<HTMLInputElement>) => void
  'aria-invalid'?: true
  'aria-describedby'?: string
}) {
  // The typed text, or null while the field shows the chosen concept.
  const [query, setQuery] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState<string | null>(null)
  const popup = useRef<HTMLDivElement>(null)
  // Where the pointer last moved, so a list scrolling under a resting pointer does not take the active option.
  const pointer = useRef<{ x: number, y: number } | null>(null)
  const listboxId = `${id}-listbox`
  const optionId = (conceptId: string) => `${id}-option-${conceptId}`

  const selected = conceptById.get(value)
  const text = query ?? (selected ? conceptOption(selected) : '')
  // Grouped by kind, so the arrow keys follow the order on screen.
  const groups = useMemo(() => conceptKinds
    .map((kind) => ({ kind, items: concepts.filter((concept) => concept.kind === kind && conceptMatches(concept, query ?? '')) }))
    .filter(({ items }) => items.length), [query])
  const results = useMemo(() => groups.flatMap(({ items }) => items), [groups])

  // A list that opens below the fold, as on a phone, scrolls into view.
  useEffect(() => {
    if (open) popup.current?.scrollIntoView?.({ block: 'nearest' })
  }, [open])

  useEffect(() => {
    if (open && active) document.getElementById(`${id}-option-${active}`)?.scrollIntoView?.({ block: 'nearest' })
  }, [open, active, id])

  function choose(conceptId: string) {
    onChange(conceptId)
    setQuery(null)
    setOpen(false)
    setActive(null)
  }

  function openList(start: 'first' | 'last' | 'selected') {
    setOpen(true)
    const current = results.find((concept) => concept.id === value)
    const pick = start === 'selected' ? current : start === 'first' ? results[0] : results.at(-1)
    setActive((current ?? pick)?.id ?? null)
  }

  function move(step: 1 | -1) {
    if (!results.length) return
    const index = results.findIndex((concept) => concept.id === active)
    const next = index === -1
      ? step === 1 ? 0 : results.length - 1
      : (index + step + results.length) % results.length
    setActive(results[next].id)
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        if (!open) openList(event.altKey ? 'selected' : 'first')
        else if (!event.altKey) move(1)
        break
      case 'ArrowUp':
        event.preventDefault()
        if (!open) openList('last')
        else if (event.altKey) setOpen(false)
        else move(-1)
        break
      case 'Enter':
        // An open list takes Enter, so it does not submit the form.
        if (!open) break
        event.preventDefault()
        if (active) choose(active)
        else setOpen(false)
        break
      case 'Escape':
        if (open) {
          event.preventDefault()
          setOpen(false)
          setQuery(null)
          setActive(null)
        } else if (text) {
          event.preventDefault()
          setQuery('')
        }
        break
    }
  }

  function blur(event: FocusEvent<HTMLInputElement>) {
    setOpen(false)
    setActive(null)
    if (query !== null) {
      // Typed text keeps a concept only when it names exactly one; otherwise the field shows its concept again.
      const named = concepts.filter((concept) => namesConcept(concept, query))
      if (!query.trim()) onChange('')
      else if (named.length === 1) onChange(named[0].id)
      setQuery(null)
    }
    onBlur(event)
  }

  const status = !open ? '' : results.length
    ? `${results.length} ${results.length === 1 ? 'concept' : 'concepts'}`
    : 'No matching concept'

  return (
    <div className="concept-combobox">
      <input
        id={id}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-activedescendant={open && active ? optionId(active) : undefined}
        autoComplete="off"
        spellCheck={false}
        placeholder="Type to search concepts"
        value={text}
        onChange={(event) => {
          const next = event.target.value
          setQuery(next)
          setOpen(true)
          setActive(next.trim() ? firstMatch(next) : null)
        }}
        onKeyDown={onKeyDown}
        onBlur={blur}
        {...aria}
      />
      <button type="button" className="concept-toggle" tabIndex={-1} aria-label="Show concepts"
        aria-expanded={open} aria-controls={listboxId}
        // Keeps the focus in the field, which closes the list when it leaves.
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => {
          document.getElementById(id)?.focus()
          if (open) setOpen(false)
          else openList('selected')
        }}>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      <div className="concept-popup" ref={popup} hidden={!open}>
        <ul role="listbox" id={listboxId} aria-label="Concepts">
          {open && groups.map(({ kind, items }) => (
            <li key={kind} role="presentation">
              <div className="concept-group-label" id={`${listboxId}-${kind}`}>{kindLabel(kind, true)}</div>
              <ul role="group" aria-labelledby={`${listboxId}-${kind}`}>
                {items.map((concept) => (
                  <li key={concept.id} id={optionId(concept.id)} role="option" aria-selected={concept.id === active}
                    className={concept.id === value ? 'is-chosen' : undefined}
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseMove={(event) => {
                      const { clientX: x, clientY: y } = event
                      if (pointer.current?.x === x && pointer.current.y === y) return
                      pointer.current = { x, y }
                      if (concept.id !== active) setActive(concept.id)
                    }}
                    onClick={() => choose(concept.id)}>
                    <span>{conceptOption(concept)}</span>
                    {concept.id === value && <Check size={16} aria-hidden="true" />}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
        {open && !results.length && <p className="concept-empty">No matching concept</p>}
      </div>
      <span className="sr-only" aria-live="polite">{status}</span>
    </div>
  )
}

/** The first concept, in the order of the list, that matches `search`. */
function firstMatch(search: string) {
  for (const kind of conceptKinds) {
    const concept = concepts.find((candidate) => candidate.kind === kind && conceptMatches(candidate, search))
    if (concept) return concept.id
  }
  return null
}
