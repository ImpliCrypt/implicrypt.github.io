import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { ArrowRight, Crosshair, ExternalLink, ShieldCheck } from 'lucide-react'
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
  useEffect(() => {
    const previous = document.title
    document.title = 'About · CryptoAtlas'
    return () => { document.title = previous }
  }, [])

  return (
    <div className="app">
      <InPageLink className="skip-link" target="about-content">Skip to content</InPageLink>
      <SiteHeader current="about" />

      <main className="about" id="about-content" tabIndex={-1}>
        <section className="about-hero" aria-labelledby="about-title">
          <div className="about-hero-text">
            <h1 id="about-title">About <span className="expressive-italic">CryptoAtlas</span></h1>
            <p className="lead">
              CryptoAtlas is an interactive reference for proven implications between cryptographic
              primitives and hardness assumptions. Each implication links to the paper that proves it
              and points to the theorem, section or page where the proof appears.
            </p>
            <div className="hero-actions">
              <Link className="about-cta" to="/">Open the atlas <ArrowRight size={16} aria-hidden="true" /></Link>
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

        <Section id="built-title" title="How it is built">
          <p>
            CryptoAtlas is a static, client-side site built with React, TypeScript, Vite, React Flow and
            Dagre. The catalog is stored in the repository as one JSON file per concept or implication and
            is bundled at build time. Automated checks validate the structure of every record in each pull
            request, and reviewers check each claim against the cited paper.
          </p>
          <div className="about-note">
            <ShieldCheck size={16} aria-hidden="true" />
            <p>
              CryptoAtlas is developed with the help of AI. Every implication cites the proof it relies on,
              so you can check each claim against the original paper.
            </p>
          </div>
        </Section>

        <Section id="contribute-title" title="Contribute">
          <p>
            CryptoAtlas grows through pull requests. Contributions to both the catalog and the code are
            welcome, from a single missing result to a fix in the interface.
          </p>
          <div className="contribute-grid">
            <article className="contribute-card">
              <h3>Add or correct results</h3>
              <p>
                Concepts live in <code>data/concepts/</code> and implications in <code>data/implications/</code>,
                one JSON file each. A pull request can add a new result, fix a statement or improve a citation.
              </p>
              <ul>
                <li>Cite the paper over HTTPS and give the theorem, section or page of the proof.</li>
                <li>List every premise that the result jointly requires.</li>
                <li>Submit each direction of an equivalence as its own result.</li>
              </ul>
              <p>Spotted a wrong claim or a broken link? A pull request with the correction is the fastest fix.</p>
              <div className="contribute-links">
                <ExternalAnchor href={`${repositoryUrl}/new/main/data/implications`}>Add a result on GitHub</ExternalAnchor>
                <ExternalAnchor href={`${repositoryUrl}/blob/main/CONTRIBUTING.md`}>Contribution guide</ExternalAnchor>
              </div>
            </article>
            <article className="contribute-card">
              <h3>Improve the code</h3>
              <p>
                Improvements to the interface, graph layout, accessibility and performance are welcome, as are
                bug fixes. Run the site locally with Node.js 24 or newer:
              </p>
              <pre><code>npm ci{'\n'}npm run dev</code></pre>
              <p>
                Before opening a pull request, run <code>npm run build</code>. It validates the catalog, checks
                TypeScript and builds the site, like the check that runs on every pull request.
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
