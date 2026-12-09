import type { ReactNode } from 'react'
import { ArrowRight, BookOpen, Code, Crosshair } from 'lucide-react'
import { Link } from 'react-router'
import contributorSummary from 'virtual:contributors'
import { referenceCount } from './bibtex'
import { citationLabel, conceptAcronym, conceptById, implicationById, implications, separations } from './catalog'
import type { Concept, ConceptKind } from './catalog'
import { ConceptCard } from './ConceptCard'
import { Contributors } from './Contributors'
import { ExternalAnchor } from './ExternalAnchor'
import { InPageLink } from './InPageLink'
import { JointResult, SampleEdge } from './JointResult'
import type { JointNode } from './JointResult'
import { SiteHeader, repositoryUrl } from './SiteHeader'

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className="about-section" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      <div className="section-body">{children}</div>
    </section>
  )
}

/* Static replicas of the graph elements. They reuse the graph classes so the legend matches the graph. */
function SampleNode({ kind, acronym, name, context }: {
  kind: ConceptKind
  acronym?: string
  name?: string
  context?: boolean
}) {
  return (
    <div className={`sample-node${name ? '' : ' compact'}`}>
      <ConceptCard kind={kind} acronym={acronym} name={name} context={context} />
    </div>
  )
}

/* A static replica of one joint-premise result from the catalog, drawn with the graph classes. */
const heroResultId = 'ddh-and-uowhf-to-ind-cca2'

/** The acronym a hero concept is labelled with, or its name if it has none. */
function shortName(concept: Concept) {
  return conceptAcronym(concept) ?? concept.name
}

function heroNode(concept: Concept): JointNode {
  return { key: concept.id, kind: concept.kind, acronym: shortName(concept), name: concept.name }
}

function HeroGraph() {
  const result = implicationById.get(heroResultId)
  const premises = result?.premises.map((id) => conceptById.get(id))
  const conclusion = result && conceptById.get(result.conclusion)
  if (!result || !conclusion || premises?.length !== 2 || !premises.every((premise) => premise !== undefined)) return null
  const [first, second] = premises

  return (
    <figure className="hero-graph">
      <JointResult premises={[heroNode(first), heroNode(second)]} conclusion={heroNode(conclusion)} />
      <figcaption>
        <span className="hero-graph-claim">
          {premises.map(shortName).join(' and ')} together imply {conclusion.name}
        </span>
        <ExternalAnchor href={result.paper.url} className="hero-graph-cite">
          {citationLabel(result)}, {result.paper.locator}
        </ExternalAnchor>
      </figcaption>
    </figure>
  )
}

function LegendTile({ title, sample, children }: { title: string; sample: ReactNode; children: ReactNode }) {
  return (
    <li className="legend-tile">
      <div className="legend-sample" aria-hidden="true">{sample}</div>
      <div className="legend-text">
        <h3>{title}</h3>
        <p>{children}</p>
      </div>
    </li>
  )
}

export function About() {
  return (
    <div className="app">
      <InPageLink className="skip-link" target="about-content">Skip to content</InPageLink>
      <SiteHeader current="home" />

      <main className="about" id="about-content" tabIndex={-1}>
        <section className="about-hero" aria-labelledby="about-title">
          <div className="about-hero-text">
            <h1 id="about-title"><span className="expressive-italic">ImpliCrypt</span></h1>
            <p className="lead">
              ImpliCrypt is an interactive reference for proven implications between cryptographic
              primitives and hardness assumptions, and for the separations that rule some out. Each result
              links to the paper that proves it and points to the theorem, section or page where the proof
              appears.
            </p>
            <div className="hero-actions">
              <Link className="about-cta" to="/graph">Open the graph <ArrowRight size={16} aria-hidden="true" /></Link>
              <ExternalAnchor href={repositoryUrl} className="about-cta secondary">View on GitHub</ExternalAnchor>
            </div>
          </div>
          <HeroGraph />
        </section>

        <Section id="reading-title" title="Reading the graph">
          <ul className="legend-grid">
            <LegendTile title="Primitives" sample={<SampleNode kind="primitive" acronym="OWF" name="One-way functions" />}>
              Cryptographic objects such as one-way functions, pseudorandom generators or public-key encryption.
            </LegendTile>
            <LegendTile title="Assumptions" sample={<SampleNode kind="assumption" acronym="DDH" name="Decisional Diffie–Hellman" />}>
              Computational problems believed to be hard, such as DDH.
            </LegendTile>
            <LegendTile title="Implications" sample={<>
              <SampleNode kind="primitive" acronym="OWF" /><SampleEdge /><SampleNode kind="primitive" acronym="PRG" />
            </>}>
              An arrow is an implication. Select it to read the statement and its proof reference.
            </LegendTile>
            <LegendTile title="Joint premises" sample={<>
              <span className="sample-stack"><SampleEdge dashed arrow={false} /><SampleEdge dashed arrow={false} /></span>
              <span className="and-node sample-and">AND</span><SampleEdge />
            </>}>
              AND joins premises that are all required together for a single result.
            </LegendTile>
            <LegendTile title="Separations" sample={<>
              <SampleNode kind="primitive" acronym="OWF" /><SampleEdge struck /><SampleNode kind="primitive" acronym="CRHF" />
            </>}>
              A struck arrow is a separation: a paper shows that no construction of the stated kind, such as a
              black-box one, gets from the premise to the conclusion.
            </LegendTile>
            <LegendTile title="Focus" sample={<span className="sample-pill"><Crosshair size={16} aria-hidden="true" /> Focus</span>}>
              Select a concept and use Focus to follow incoming or outgoing paths, with a chosen direction
              and number of steps.
            </LegendTile>
            <LegendTile title="Also required" sample={<SampleNode kind="assumption" name="Decisional Diffie–Hellman" context />}>
              When following outgoing paths, a dashed node marks a premise displayed only for context.
            </LegendTile>
          </ul>
        </Section>

        <Section id="contribute-title" title="Contribute">
          <Contributors summary={contributorSummary} papers={referenceCount([...implications, ...separations])}>
            <p>
              ImpliCrypt rests on two assumptions: the people who add, check and build its results, and the
              papers that prove them. It is open source under the{' '}
              <ExternalAnchor href={`${repositoryUrl}/blob/main/LICENSE`}>MIT License</ExternalAnchor>.
            </p>
          </Contributors>
          <p className="contribute-lead">Join them in one of two ways, depending on your background.</p>
          <div className="contribute-grid">
            <article className="contribute-card">
              <p className="contribute-audience"><BookOpen size={16} aria-hidden="true" /> For researchers and students</p>
              <h3>Add or correct results</h3>
              <p>
                Know a result that is missing, a statement that needs a condition, or a citation that points to
                the wrong place? Propose it with a reference to the paper that proves it. A short form writes the
                record and opens it on GitHub.
              </p>
              <div className="contribute-links">
                <Link to="/suggest">Suggest a result <ArrowRight size={16} aria-hidden="true" /></Link>
                <ExternalAnchor href={`${repositoryUrl}/blob/main/CONTRIBUTING.md`}>Contribution guide</ExternalAnchor>
              </div>
            </article>
            <article className="contribute-card">
              <p className="contribute-audience"><Code size={16} aria-hidden="true" /> For developers and designers</p>
              <h3>Improve the site</h3>
              <p>
                Help with the interface, the graph layout, accessibility or performance, or fix a bug you ran into.
              </p>
              <div className="contribute-links">
                <ExternalAnchor href={repositoryUrl}>Repository</ExternalAnchor>
                <ExternalAnchor href={`${repositoryUrl}/pulls`}>Pull requests</ExternalAnchor>
              </div>
            </article>
          </div>
        </Section>
      </main>
    </div>
  )
}
