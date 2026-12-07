import type { ReactNode } from 'react'
import { ArrowRight, BookOpen, Code, Crosshair, ExternalLink } from 'lucide-react'
import { Link } from 'react-router'
import { citationLabel, conceptById, implicationById } from './catalog'
import type { Concept } from './catalog'
import { InPageLink } from './InPageLink'
import { SiteHeader, repositoryUrl } from './SiteHeader'

function ExternalAnchor({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  return (
    <a href={href} className={className} target="_blank" rel="noopener noreferrer">
      {children}
      <ExternalLink size={14} aria-hidden="true" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  )
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className="about-section" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      <div className="section-body">{children}</div>
    </section>
  )
}

/* Static replicas of the graph elements. They reuse the graph classes so the legend matches the atlas. */
function SampleNode({ kind, acronym, name, context }: {
  kind: 'primitive' | 'assumption'
  acronym?: string
  name?: string
  context?: boolean
}) {
  return (
    <div className={`sample-node${name ? '' : ' compact'}`}>
      <div className={`concept-node ${kind}${context ? ' is-context' : ''}`}>
        <div className="node-meta">
          <span className={`kind-mark ${kind}`} />
          {acronym && <span className="node-acronym">{acronym}</span>}
          {context && <span className="node-kind">Also required</span>}
        </div>
        {name && <span className="node-name">{name}</span>}
      </div>
    </div>
  )
}

function SampleEdge({ dashed, arrow = true }: { dashed?: boolean; arrow?: boolean }) {
  return (
    <svg className={`sample-edge${dashed ? ' dashed' : ''}`} viewBox="0 0 44 12" width={44} height={12}>
      <path d={arrow ? 'M1 6 H40' : 'M1 6 H43'} />
      {arrow && <path className="arrow-head" d="M34 1.5 L41 6 L34 10.5" />}
    </svg>
  )
}

/* A static replica of one joint-premise result from the catalog, drawn with the graph classes. */
const heroResultId = 'ddh-and-uowhf-to-ind-cca2'

function HeroNode({ concept }: { concept: Concept }) {
  return (
    <div className="hero-node">
      <div className={`concept-node ${concept.kind}`}>
        <div className="node-meta">
          <span className={`kind-mark ${concept.kind}`} />
          <span className="node-acronym">{concept.aliases?.[0] ?? concept.name}</span>
        </div>
        <span className="node-name">{concept.name}</span>
      </div>
    </div>
  )
}

function HeroGraph() {
  const result = implicationById.get(heroResultId)
  const premises = result?.premises.map((id) => conceptById.get(id))
  const conclusion = result && conceptById.get(result.conclusion)
  if (!result || !conclusion || !premises?.every((premise) => premise !== undefined)) return null

  const acronym = (concept: Concept) => concept.aliases?.[0] ?? concept.name
  return (
    <figure className="hero-graph">
      <div className="hero-graph-canvas" aria-hidden="true">
        <div className="hero-premises">
          {premises.map((premise) => <HeroNode key={premise.id} concept={premise} />)}
        </div>
        <span className="hero-join">
          <svg viewBox="0 0 32 160" preserveAspectRatio="none">
            <path d="M0 36 C18 36 14 80 32 80" vectorEffect="non-scaling-stroke" />
            <path d="M0 124 C18 124 14 80 32 80" vectorEffect="non-scaling-stroke" />
          </svg>
        </span>
        <span className="and-node hero-and">AND</span>
        <SampleEdge />
        <div className="hero-conclusion"><HeroNode concept={conclusion} /></div>
      </div>
      <figcaption>
        <span className="hero-graph-claim">
          {premises.map(acronym).join(' and ')} together imply {conclusion.name}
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
            <h1 id="about-title"><span className="expressive-italic">CryptoAtlas</span></h1>
            <p className="lead">
              CryptoAtlas is an interactive reference for proven implications between cryptographic
              primitives and hardness assumptions. Each implication links to the paper that proves it
              and points to the theorem, section or page where the proof appears.
            </p>
            <div className="hero-actions">
              <Link className="about-cta" to="/atlas">Open the atlas <ArrowRight size={16} aria-hidden="true" /></Link>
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
            <LegendTile title="Focus" sample={<span className="sample-pill"><Crosshair size={16} aria-hidden="true" /> Focus</span>}>
              Select a concept and use Focus to follow incoming or outgoing paths, with a chosen direction
              and number of steps.
            </LegendTile>
            <LegendTile title="Also required" sample={<SampleNode kind="assumption" name="Decisional Diffie–Hellman" context />}>
              When following outgoing paths, a dashed node marks a premise displayed only for context.
            </LegendTile>
          </ul>
        </Section>

        <Section id="sources-title" title="Sources and review">
          <p>
            CryptoAtlas is developed with the help of AI, but its results are verified by people. Every result
            contributed to the catalog is checked by a human reviewer against the paper that proves it before
            it is added.
          </p>
        </Section>

        <Section id="contribute-title" title="Contribute">
          <p>
            CryptoAtlas is open source and grows through contributions on GitHub. There are two ways to help,
            depending on your background.
          </p>
          <div className="contribute-grid">
            <article className="contribute-card">
              <p className="contribute-audience"><BookOpen size={16} aria-hidden="true" /> For researchers and students</p>
              <h3>Add or correct results</h3>
              <p>
                Know a result that is missing, a statement that needs a condition, or a citation that points to
                the wrong place? Propose it with a reference to the paper that proves it.
              </p>
              <div className="contribute-links">
                <ExternalAnchor href={`${repositoryUrl}/blob/main/CONTRIBUTING.md`}>Contribution guide</ExternalAnchor>
                <ExternalAnchor href={`${repositoryUrl}/new/main/data/implications`}>Add a result on GitHub</ExternalAnchor>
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
