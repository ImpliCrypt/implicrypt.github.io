import { useEffect, useMemo, useRef, useState } from 'react'
import type { FocusEvent, FormEvent, ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { ChevronRight, Copy, Download, ExternalLink, Plus, X } from 'lucide-react'
import { useSearchParams } from 'react-router'
import {
  citationLabel, conceptAcronym, conceptById, conceptKinds, conceptName, concepts, implicationById, kindLabel,
  reductionLabel, separationById,
} from './catalog'
import type { Concept, ReductionClass, Result } from './catalog'
import { CopyButton, downloadText } from './ExportMenu'
import { ExternalAnchor } from './ExternalAnchor'
import { InPageLink } from './InPageLink'
import { paperTypes, proofTools, reductionClasses } from './recordRules'
import { SiteHeader, repositoryUrl } from './SiteHeader'
import {
  buildRecord, changedFields, draftFromResult, draftIssues, editResultUrl, emptyDraft, newResultUrl, recordJson,
  recordPath, relationOf, suggestedId,
} from './suggestion'
import type { PaperDraft, PaperType, Relation, ResultDraft } from './suggestion'

type FormControl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement

/** The attributes that tie a control to its label, hint and error. */
interface ControlProps {
  id: string
  'aria-invalid'?: true
  'aria-describedby'?: string
  onBlur: (event: FocusEvent<FormControl>) => void
}

/** The ID of the control for a draft field, such as `suggest-paper-title` for `paper.title`. */
function fieldId(path: string) {
  return `suggest-${path.replaceAll('.', '-')}`
}

const paperTypeLabels: Record<PaperType, string> = {
  article: 'Journal article',
  inproceedings: 'Conference paper',
  book: 'Book',
  techreport: 'Technical report',
  misc: 'Other',
}

const reductionHints: Record<ReductionClass, string> = {
  'fully-black-box': 'The construction uses the premise, and its security proof uses the adversary, only as black boxes.',
  'semi-black-box': 'The construction uses the premise only as a black box; its security proof may use the adversary’s code.',
  relativizing: 'An oracle makes the premise hold and the conclusion fail, which rules out every relativizing proof.',
}

/** The bibliographic fields that sit in a collapsed section. */
const bibliographicFields = ['type', 'venue', 'doi', 'pages'] as const

function hasBibliography(paper: PaperDraft) {
  return bibliographicFields.some((key) => paper[key] !== '')
}

function conceptOption(concept: Concept) {
  const acronym = conceptAcronym(concept)
  return acronym && acronym !== concept.name ? `${concept.name} (${acronym})` : concept.name
}

function Field({ id, label, hint, error, optional, className, onBlur, children }: {
  id: string
  label: ReactNode
  hint?: ReactNode
  error?: string
  optional?: boolean
  className?: string
  onBlur: ControlProps['onBlur']
  children: (control: ControlProps) => ReactNode
}) {
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  return (
    <div className={`form-field${error ? ' has-error' : ''}${className ? ` ${className}` : ''}`}>
      <label htmlFor={id}>
        {label}{optional && <span className="optional"> (optional)</span>}
      </label>
      {hint && <p className="field-hint" id={hintId}>{hint}</p>}
      {error && <p className="field-error" id={errorId}><span className="sr-only">Error:</span> {error}</p>}
      {children({
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': [errorId, hintId].filter(Boolean).join(' ') || undefined,
        onBlur,
      })}
    </div>
  )
}

function ConceptSelect({ value, onChange, ...control }: ControlProps & { value: string; onChange: (id: string) => void }) {
  return (
    <select {...control} value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">Choose a concept</option>
      {conceptKinds.map((kind) => (
        <optgroup key={kind} label={kindLabel(kind, true)}>
          {concepts.filter((concept) => concept.kind === kind).map((concept) => (
            <option key={concept.id} value={concept.id}>{conceptOption(concept)}</option>
          ))}
        </optgroup>
      ))}
    </select>
  )
}

type FieldProps = (path: string) => { id: string; error?: string; onBlur: ControlProps['onBlur'] }

function PaperFields({ prefix, noun, paper, locatorHint, field, onChange, bibliographyOpen, onBibliographyToggle }: {
  prefix: string
  noun: string
  paper: PaperDraft
  locatorHint: string
  field: FieldProps
  onChange: (key: keyof PaperDraft, value: string) => void
  bibliographyOpen: boolean
  onBibliographyToggle: (open: boolean) => void
}) {
  const at = (key: keyof PaperDraft) => field(`${prefix}.${key}`)
  const text = (key: keyof PaperDraft) => ({
    value: paper[key],
    onChange: (event: { target: { value: string } }) => onChange(key, event.target.value),
  })

  return (
    <>
      <Field {...at('title')} label="Title">{(control) => <input type="text" {...control} {...text('title')} />}</Field>
      <Field {...at('authors')} label="Authors" hint={`One per line, in the order the ${noun} lists them.`}>
        {(control) => <textarea rows={3} {...control} {...text('authors')} />}
      </Field>
      <div className="field-row">
        <Field {...at('year')} label="Year">
          {(control) => <input type="text" inputMode="numeric" autoComplete="off" {...control} {...text('year')} />}
        </Field>
        <Field {...at('url')} label="Link" hint="An HTTPS link to the paper or its publisher’s record.">
          {(control) => <input type="url" autoComplete="url" spellCheck={false} {...control} {...text('url')} />}
        </Field>
      </div>
      <Field {...at('locator')} label="Proof location" hint={locatorHint}>
        {(control) => <input type="text" {...control} {...text('locator')} />}
      </Field>
      <details className="optional-fields" open={bibliographyOpen}
        onToggle={(event) => onBibliographyToggle(event.currentTarget.open)}>
        <summary>
          <ChevronRight className="disclosure-icon" size={16} aria-hidden="true" />
          Bibliographic details for BibTeX <span className="optional">(optional)</span>
        </summary>
        <div className="optional-fields-body">
          <div className="field-row">
            <Field {...at('type')} label="Entry type">
              {(control) => (
                <select {...control} value={paper.type} onChange={(event) => onChange('type', event.target.value)}>
                  <option value="">Not specified</option>
                  {paperTypes.map((type) => <option key={type} value={type}>{paperTypeLabels[type]}</option>)}
                </select>
              )}
            </Field>
            <Field {...at('pages')} label="Pages" hint="Such as 13–25.">
              {(control) => <input type="text" autoComplete="off" {...control} {...text('pages')} />}
            </Field>
          </div>
          <Field {...at('venue')} label="Venue" hint="The journal, proceedings, publisher or institution, matching the type.">
            {(control) => <input type="text" {...control} {...text('venue')} />}
          </Field>
          <Field {...at('doi')} label="DOI" hint="Such as 10.1007/BFb0055717. Leave it out when the link is already a DOI link.">
            {(control) => <input type="text" autoComplete="off" spellCheck={false} {...control} {...text('doi')} />}
          </Field>
        </div>
      </details>
    </>
  )
}

type Outcome =
  | { type: 'opened'; url: string }
  | { type: 'copied' | 'copy-failed'; url: string }
  | { type: 'unchanged' }

const relationOptions: [Relation, string][] = [['implication', 'Implication'], ['separation', 'Separation']]

const catalogIds = { concepts: conceptById, implications: implicationById, separations: separationById }

/** The form for a new result, or for a correction of `original`. */
function SuggestForm({ original }: { original?: Result }) {
  const [draft, setDraft] = useState<ResultDraft>(() => original ? draftFromResult(original) : emptyDraft())
  const [autoId, setAutoId] = useState(!original)
  const [touched, setTouched] = useState<ReadonlySet<string>>(new Set())
  const [submitted, setSubmitted] = useState(false)
  const [summaryRequest, setSummaryRequest] = useState(0)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [bibliographyOpen, setBibliographyOpen] = useState(() => ({
    paper: hasBibliography(draft.paper),
    mechanization: hasBibliography(draft.mechanization.paper),
  }))
  const submissionVersion = useRef(0)
  const summary = useRef<HTMLDivElement>(null)

  const record = useMemo(() => buildRecord(draft), [draft])
  const json = recordJson(record)
  const issues = useMemo(() => draftIssues(draft, { ...catalogIds, editing: original?.id }), [draft, original])
  const issueByField = new Map(issues.map(({ field, message }) => [field, message]))
  const link = newResultUrl(record)
  const changes = original ? changedFields(original, record) : []
  const pastes = Boolean(original) || !link.prefilled

  useEffect(() => {
    if (summaryRequest) summary.current?.focus()
  }, [summaryRequest])

  const field: FieldProps = (path) => ({
    id: fieldId(path),
    error: submitted || touched.has(path) ? issueByField.get(path) : undefined,
    // A field shows its errors once it has a value, or after a submission, so moving past it does not.
    onBlur: (event) => {
      if (event.currentTarget.value.trim() && !touched.has(path)) setTouched(new Set(touched).add(path))
    },
  })

  function update(change: (current: ResultDraft) => ResultDraft) {
    submissionVersion.current++
    setDraft(change)
    setOutcome(null)
  }

  /** Keeps the ID in step with the premises, conclusion and kind of result until the reader edits it. */
  function withId(next: ResultDraft) {
    return autoId ? { ...next, id: suggestedId(next.premises, next.conclusion, next.relation) } : next
  }

  function focusField(path: string) {
    document.getElementById(fieldId(path))?.focus()
  }

  function setPremise(index: number, id: string) {
    update((current) => withId({ ...current, premises: current.premises.map((premise, i) => i === index ? id : premise) }))
  }

  function addPremise() {
    flushSync(() => update((current) => ({ ...current, premises: [...current.premises, ''] })))
    focusField(`premises.${draft.premises.length}`)
  }

  function removePremise(index: number) {
    flushSync(() => update((current) => withId({ ...current, premises: current.premises.filter((_, i) => i !== index) })))
    focusField(`premises.${Math.max(0, index - 1)}`)
  }

  function setPaper(section: 'paper' | 'mechanization', key: keyof PaperDraft, value: string) {
    update((current) => section === 'paper'
      ? { ...current, paper: { ...current.paper, [key]: value } }
      : { ...current, mechanization: { ...current.mechanization, paper: { ...current.mechanization.paper, [key]: value } } })
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const version = ++submissionVersion.current
    setOutcome(null)
    setSubmitted(true)
    if (issues.length) {
      const hidden = (prefix: string) => issues.some(({ field: path }) =>
        bibliographicFields.some((key) => path === `${prefix}.${key}`))
      setBibliographyOpen((open) => ({
        paper: open.paper || hidden('paper'),
        mechanization: open.mechanization || hidden('mechanization.paper'),
      }))
      setSummaryRequest((count) => count + 1)
      return
    }
    if (original && !changes.length) {
      setOutcome({ type: 'unchanged' })
      return
    }
    if (!pastes) {
      // Opened before any await, so popup blockers see the click.
      window.open(link.url, '_blank', 'noopener,noreferrer')
      setOutcome({ type: 'opened', url: link.url })
      return
    }
    const url = original ? editResultUrl(original.id, relationOf(original)) : link.url
    try {
      await navigator.clipboard.writeText(json)
      if (version === submissionVersion.current) setOutcome({ type: 'copied', url })
    } catch {
      if (version === submissionVersion.current) setOutcome({ type: 'copy-failed', url })
    }
  }

  const single = draft.premises.length === 1
  const separation = draft.relation === 'separation'
  const path = recordPath(record.id, draft.relation)

  return (
    <div className="suggest-layout">
      <form className="suggest-form" noValidate onSubmit={(event) => void submit(event)}>
        {submitted && issues.length > 0 && (
          <div className="error-summary" ref={summary} tabIndex={-1} aria-labelledby="error-summary-title">
            <h2 id="error-summary-title">
              Fix {issues.length === 1 ? 'this field' : `these ${issues.length} fields`} before submitting
            </h2>
            <ul>
              {issues.map(({ field: issuePath, message }) => (
                <li key={issuePath}><InPageLink target={fieldId(issuePath)}>{message}</InPageLink></li>
              ))}
            </ul>
          </div>
        )}

        <section className="form-section" aria-labelledby="suggest-section-result">
          <h2 id="suggest-section-result">Result</h2>
          {!original && (
            <fieldset className="form-field relation-field" aria-describedby="suggest-relation-hint">
              <legend>Kind of result</legend>
              <p className="field-hint" id="suggest-relation-hint">
                A separation shows that the premises do not imply the conclusion through a class of reductions.
              </p>
              <div className="relation-options">
                {relationOptions.map(([value, label]) => (
                  <label key={value} className="check-field">
                    <input type="radio" name="suggest-relation" value={value} checked={draft.relation === value}
                      onChange={() => update((current) => withId({ ...current, relation: value }))} />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <fieldset className="form-field premises-field" aria-describedby="suggest-premises-hint">
            <legend>{single ? 'Premise' : 'Premises'}</legend>
            <p className="field-hint" id="suggest-premises-hint">
              {separation
                ? 'List every premise that, even together with the others, does not yield the conclusion. The graph joins several premises with an AND node.'
                : 'List every premise the proof needs together. The graph joins several premises with an AND node.'}
            </p>
            <ul className="premise-rows">
              {draft.premises.map((premise, index) => {
                const premisePath = `premises.${index}`
                const { id, error, onBlur } = field(premisePath)
                const label = single ? 'Premise' : `Premise ${index + 1}`
                return (
                  <li key={index} className={error ? 'has-error' : undefined}>
                    {error && <p className="field-error" id={`${id}-error`}><span className="sr-only">Error:</span> {error}</p>}
                    <div className="premise-row">
                      <label className="sr-only" htmlFor={id}>{label}</label>
                      <ConceptSelect id={id} value={premise} onChange={(value) => setPremise(index, value)} onBlur={onBlur}
                        aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} />
                      {!single && (
                        <button type="button" className="icon-button" aria-label={`Remove premise ${index + 1}`}
                          onClick={() => removePremise(index)}>
                          <X size={16} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
            <button type="button" className="link-button" onClick={addPremise}>
              <Plus size={16} aria-hidden="true" /> Add another premise
            </button>
          </fieldset>

          <Field {...field('conclusion')} label="Conclusion"
            hint={separation ? 'What the premises do not imply.' : 'What the premises imply.'}>
            {(control) => (
              <ConceptSelect {...control} value={draft.conclusion}
                onChange={(id) => update((current) => withId({ ...current, conclusion: id }))} />
            )}
          </Field>
          <p className="field-hint concept-missing">
            Concept missing? Add it by hand, following the{' '}
            <ExternalAnchor href={`${repositoryUrl}/blob/main/CONTRIBUTING.md#adding-a-concept`}>guide to adding a concept</ExternalAnchor>.
          </p>

          <Field {...field('statement')} label="Statement" hint={separation
            ? 'One or two sentences. Name the constructions ruled out, and say so when the paper separates a stronger premise or a weaker conclusion.'
            : 'One or two sentences. State any conditions on parameters, security notions or adversary models.'}>
            {(control) => (
              <textarea rows={4} {...control} value={draft.statement}
                onChange={(event) => update((current) => ({ ...current, statement: event.target.value }))} />
            )}
          </Field>

          {separation ? (
            <Field {...field('reduction')} label="Ruled-out reductions" hint={draft.reduction
              ? reductionHints[draft.reduction]
              : 'The strongest class the paper rules out. Choose fully black-box when the paper does not say.'}>
              {(control) => (
                <select {...control} value={draft.reduction}
                  onChange={(event) => update((current) => ({ ...current, reduction: event.target.value as ResultDraft['reduction'] }))}>
                  <option value="">Choose a class of reductions</option>
                  {reductionClasses.map((reduction) => <option key={reduction} value={reduction}>{reductionLabel(reduction)}</option>)}
                </select>
              )}
            </Field>
          ) : (
            <div className="form-field">
              <label className="check-field">
                <input type="checkbox" checked={draft.randomOracle} aria-describedby="suggest-model-hint"
                  onChange={(event) => update((current) => ({ ...current, randomOracle: event.target.checked }))} />
                The proof uses the random oracle model
              </label>
              <p className="field-hint" id="suggest-model-hint">
                Say so in the statement too. The graph marks the result with a ROM badge.
              </p>
            </div>
          )}

          <Field {...field('id')} label="Record ID" hint={original
            ? 'The ID names the file, so a correction keeps it.'
            : 'It also names the file. The form fills it in from the premises and conclusion.'}>
            {(control) => (
              <input type="text" autoComplete="off" spellCheck={false} readOnly={Boolean(original)} {...control}
                value={draft.id} onChange={(event) => {
                  const id = event.target.value
                  setAutoId(id.trim() === '')
                  update((current) => ({ ...current, id }))
                }} />
            )}
          </Field>
        </section>

        <section className="form-section" aria-labelledby="suggest-section-paper">
          <h2 id="suggest-section-paper">Proof reference</h2>
          <PaperFields prefix="paper" noun="paper" paper={draft.paper} field={field}
            locatorHint="The theorem, section or page where the proof appears, such as Theorem 1."
            onChange={(key, value) => setPaper('paper', key, value)}
            bibliographyOpen={bibliographyOpen.paper}
            onBibliographyToggle={(open) => setBibliographyOpen((current) => ({ ...current, paper: open }))} />
        </section>

        {!separation && <section className="form-section" aria-labelledby="suggest-section-mechanization">
          <h2 id="suggest-section-mechanization">Machine-checked proof <span className="optional">(optional)</span></h2>
          <div className="form-field">
            <label className="check-field">
              <input type="checkbox" checked={draft.machineChecked} aria-describedby="suggest-mechanization-hint"
                onChange={(event) => update((current) => ({ ...current, machineChecked: event.target.checked }))} />
              A peer-reviewed paper proves this result in a proof assistant
            </label>
            <p className="field-hint" id="suggest-mechanization-hint">
              Only when the formal theorem has the same premises, security notion and model.
            </p>
          </div>
          {draft.machineChecked && (
            <>
              <Field {...field('mechanization.tool')} label="Proof assistant">
                {(control) => (
                  <select {...control} value={draft.mechanization.tool} onChange={(event) => update((current) => ({
                    ...current, mechanization: { ...current.mechanization, tool: event.target.value as typeof current.mechanization.tool },
                  }))}>
                    <option value="">Choose a proof assistant</option>
                    {proofTools.map((tool) => <option key={tool} value={tool}>{tool}</option>)}
                  </select>
                )}
              </Field>
              <PaperFields prefix="mechanization.paper" noun="formal proof paper" paper={draft.mechanization.paper}
                field={field} locatorHint="Where the paper states the formal theorem, such as Section 4, Theorem 1."
                onChange={(key, value) => setPaper('mechanization', key, value)}
                bibliographyOpen={bibliographyOpen.mechanization}
                onBibliographyToggle={(open) => setBibliographyOpen((current) => ({ ...current, mechanization: open }))} />
              <Field {...field('mechanization.artifact')} label="Formal development" optional
                hint="A link to the proof scripts, such as a GitHub repository.">
                {(control) => (
                  <input type="url" spellCheck={false} {...control} value={draft.mechanization.artifact}
                    onChange={(event) => update((current) => ({
                      ...current, mechanization: { ...current.mechanization, artifact: event.target.value },
                    }))} />
                )}
              </Field>
              <Field {...field('mechanization.scope')} label="Scope" optional
                hint="Restrictions of the formal theorem, such as message length, admitted axioms or an abstract instantiation.">
                {(control) => (
                  <textarea rows={3} {...control} value={draft.mechanization.scope}
                    onChange={(event) => update((current) => ({
                      ...current, mechanization: { ...current.mechanization, scope: event.target.value },
                    }))} />
                )}
              </Field>
            </>
          )}
        </section>}

        <div className="suggest-submit">
          {original && (
            <p className="field-hint">
              {changes.length ? `Changed: ${changes.join(', ')}.` : 'No changes yet.'}
            </p>
          )}
          <button type="submit" className="about-cta">
            {pastes ? <><Copy size={16} aria-hidden="true" /> Copy JSON for GitHub</> : <>
              Open on GitHub <ExternalLink size={16} aria-hidden="true" />
              <span className="sr-only"> (opens in a new tab)</span>
            </>}
          </button>
          <div className="suggest-outcome" role="status">
            {outcome?.type === 'unchanged' && <p>Edit a field before submitting a correction.</p>}
            {outcome?.type === 'opened' && (
              <p>
                GitHub opened <code>{path}</code> in a new tab with the record filled in. Commit it to a new branch
                and open a pull request. If no tab opened,{' '}
                <ExternalAnchor href={outcome.url}>open the file on GitHub</ExternalAnchor>.
              </p>
            )}
            {(outcome?.type === 'copied' || outcome?.type === 'copy-failed') && (
              <ol>
                <li>
                  {outcome.type === 'copied'
                    ? 'The JSON is on your clipboard.'
                    : 'Your browser blocked the clipboard. Copy the JSON from the preview instead.'}
                </li>
                <li>
                  {original ? (
                    <><ExternalAnchor href={outcome.url}>Open <code>{path}</code> on GitHub</ExternalAnchor> and replace
                      its contents with the JSON.</>
                  ) : (
                    <><ExternalAnchor href={outcome.url}>Create <code>{path}</code> on GitHub</ExternalAnchor> and paste
                      the JSON as its contents. The record is too long to fill in through a link.</>
                  )}
                </li>
                <li>Commit the change to a new branch and open a pull request.</li>
              </ol>
            )}
          </div>
        </div>
      </form>

      <aside className="suggest-preview" aria-labelledby="preview-title">
        <div className="preview-heading">
          <h2 id="preview-title">Record preview</h2>
          <code className="preview-path">{path}</code>
        </div>
        <pre className="preview-code" tabIndex={0} aria-label="JSON record"><code>{json}</code></pre>
        <div className="preview-actions">
          <CopyButton className="link-button" text={() => json} copiedLabel="JSON copied">
            <Copy size={16} aria-hidden="true" /> Copy JSON
          </CopyButton>
          <button type="button" className="link-button"
            onClick={() => downloadText(`${record.id || 'result'}.json`, 'application/json', json)}>
            <Download size={16} aria-hidden="true" /> Download
          </button>
        </div>
      </aside>
    </div>
  )
}

/** A result in words, such as "from Decisional Diffie–Hellman and … to IND-CCA2 public-key encryption". */
function fromTo(result: Result) {
  return `from ${result.premises.map(conceptName).join(' and ')} to ${conceptName(result.conclusion)}`
}

export function SuggestPage() {
  const [params] = useSearchParams()
  const editId = params.get('edit')
  const original = editId ? implicationById.get(editId) ?? separationById.get(editId) : undefined
  const title = original ? 'Suggest a correction' : 'Suggest a result'

  useEffect(() => {
    const previous = document.title
    document.title = `${title} · ImpliCrypt`
    return () => { document.title = previous }
  }, [title])

  return (
    <div className="app">
      <InPageLink className="skip-link" target="suggest-content">Skip to content</InPageLink>
      <SiteHeader current="suggest" />

      <main className="about suggest" id="suggest-content" tabIndex={-1}>
        <header className="suggest-intro">
          <h1>{title}</h1>
          {original ? (
            <p className="lead">
              Correct the {relationOf(original)} {fromTo(original)} ({citationLabel(original)}). Edit the fields, then
              copy the JSON into the file on GitHub to propose the change. Reviewers check it against the cited proof.
            </p>
          ) : (
            <p className="lead">
              Describe a proven implication between concepts in the catalog, or a separation that rules one out. The
              form checks each field, writes the JSON record and opens it on GitHub, ready for a pull request.
              Reviewers check the claim against the cited proof.
            </p>
          )}
          <p>GitHub asks you to fork the repository if you cannot write to it.</p>
          <div className="contribute-links">
            <ExternalAnchor href={`${repositoryUrl}/blob/main/CONTRIBUTING.md`}>Contribution guide</ExternalAnchor>
          </div>
        </header>
        {editId && !original && (
          <p className="suggest-notice" role="status">
            No result has the ID <code>{editId}</code>. You can suggest a new result instead.
          </p>
        )}
        <SuggestForm key={original?.id ?? 'new'} original={original} />
      </main>
    </div>
  )
}
