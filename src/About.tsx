import type { ReactNode } from 'react'
import { ArrowRight, ExternalLink } from 'lucide-react'
import { concepts, implications } from './catalog'
import { SiteHeader, repositoryUrl } from './SiteHeader'

function ExternalAnchor({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
      <ExternalLink size={14} aria-hidden="true" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  )
}

export function About() {
  return (
    <div className="app">
      <a className="skip-link" href="#about-content">Skip to content</a>
      <SiteHeader current="about" />

      <main className="about" id="about-content">
        <section className="about-intro" aria-labelledby="about-title">
          <h1 id="about-title">About CryptoAtlas</h1>
          <p>
            CryptoAtlas is an interactive reference for proven implications between cryptographic
            primitives and hardness assumptions. Each implication links to the paper that proves it
            and points to the theorem, section or page where the proof appears.
          </p>
          <p>
            The catalog currently lists <strong>{concepts.length}</strong> concepts
            and <strong>{implications.length}</strong> implications.
          </p>
          <a className="about-cta" href="./">Open the atlas <ArrowRight size={16} aria-hidden="true" /></a>
        </section>

        <section className="about-section" aria-labelledby="reading-title">
          <h2 id="reading-title">Reading the graph</h2>
          <ul className="about-legend">
            <li><span className="kind-mark primitive" aria-hidden="true" /><span><strong>Primitives</strong> are cryptographic objects such as one-way functions, pseudorandom generators or public-key encryption.</span></li>
            <li><span className="kind-mark assumption" aria-hidden="true" /><span><strong>Assumptions</strong> are computational problems believed to be hard, such as DDH.</span></li>
            <li><ArrowRight size={16} aria-hidden="true" /><span><strong>An arrow</strong> is an implication. Select it to read the statement and its proof reference.</span></li>
            <li><span className="and-mark">AND</span><span><strong>AND</strong> joins premises that are all required together for a single result.</span></li>
          </ul>
          <p>
            Select a concept and use <strong>Focus</strong> to follow incoming or outgoing paths, with a
            chosen direction and number of steps. When following outgoing paths, <strong>Also
            required</strong> marks a premise displayed only for context.
          </p>
        </section>

        <section className="about-section" aria-labelledby="built-title">
          <h2 id="built-title">How it is built</h2>
          <p>
            CryptoAtlas is a static, client-side site built with React, TypeScript, Vite, React Flow and
            Dagre. The catalog is stored in the repository as one JSON file per concept or implication and
            is bundled at build time. Automated checks validate the structure of every record in each pull
            request, and reviewers check each claim against the cited paper.
          </p>
          <p>
            CryptoAtlas is developed with the help of AI. Every implication cites the proof it relies on,
            so you can check each claim against the original paper.
          </p>
        </section>

        <section className="about-section" aria-labelledby="contribute-title">
          <h2 id="contribute-title">Contribute</h2>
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
        </section>
      </main>
    </div>
  )
}
