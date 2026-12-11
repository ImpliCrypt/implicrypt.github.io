import { useEffect } from 'react'
import { Link } from 'react-router'
import { ExternalAnchor } from './ExternalAnchor'
import { InPageLink } from './InPageLink'
import { repository, repositoryUrl } from './repository'
import { Section } from './Section'
import { SiteHeader } from './SiteHeader'

const contributionGuide = `${repositoryUrl}/blob/main/CONTRIBUTING.md`

/** An email address written as `user (at) domain`, without a link, so it is harder for spam bots to collect. */
function MaskedEmail({ user, domain }: { user: string; domain: string }) {
  return <span className="masked-email">{user} (at) {domain}</span>
}

export function AboutPage() {
  useEffect(() => {
    const previous = document.title
    document.title = 'About · ImpliCrypt'
    return () => { document.title = previous }
  }, [])

  return (
    <div className="app">
      <InPageLink className="skip-link" target="about-page-content">Skip to content</InPageLink>
      <SiteHeader current="about" />

      <main className="about about-page" id="about-page-content" tabIndex={-1}>
        <header className="page-intro">
          <h1>About</h1>
          <p className="lead">
            ImpliCrypt was created and is maintained by{' '}
            <ExternalAnchor href="https://herbrant.github.io">Davide Carnemolla</ExternalAnchor> and{' '}
            <ExternalAnchor href="https://pur2all.github.io">Francesco Migliaro</ExternalAnchor>.
          </p>
          <p>
            We thank everyone who has suggested a result, corrected a statement or a citation, or improved the site.{' '}
            <ExternalAnchor href={`${repositoryUrl}/blob/main/CONTRIBUTORS.md`}>CONTRIBUTORS.md</ExternalAnchor> lists
            them.
          </p>
          <p>
            The site is built with <ExternalAnchor href="https://react.dev/" icon={false}>React</ExternalAnchor>,{' '}
            <ExternalAnchor href="https://www.typescriptlang.org/" icon={false}>TypeScript</ExternalAnchor> and{' '}
            <ExternalAnchor href="https://vite.dev/" icon={false}>Vite</ExternalAnchor>.{' '}
            <ExternalAnchor href="https://reactflow.dev/" icon={false}>React Flow</ExternalAnchor> draws the graph
            and <ExternalAnchor href="https://eclipse.dev/elk/" icon={false}>ELK Layered</ExternalAnchor> lays it
            out. <ExternalAnchor href="https://pages.github.com/" icon={false}>GitHub Pages</ExternalAnchor> hosts it.
          </p>
        </header>

        <Section id="suggestions-title" title="Suggestions and corrections">
          <p>
            <strong>The preferred way to report an error or to propose a result is through GitHub.</strong> The{' '}
            <Link to="/suggest">Suggest a result</Link> form writes the record of a new result and opens it on GitHub,
            ready for a pull request. To correct a result, select its arrow in the <Link to="/graph">graph</Link> and
            choose <strong>Suggest a correction</strong>. For anything else, such as a missing concept or a problem with
            the site, <ExternalAnchor href={`${repositoryUrl}/issues`}>open an issue</ExternalAnchor> or send a pull
            request.
          </p>
          <p>
            You can also write to us at <MaskedEmail user="davide.carnemolla" domain="phd.unict.it" /> or{' '}
            <MaskedEmail user="migliaro" domain="irif.fr" />.
          </p>

          <h3 id="pull-request-title">How to submit a pull request</h3>
          <ol className="steps" aria-labelledby="pull-request-title">
            <li>
              <p>
                Sign in to GitHub, or <ExternalAnchor href="https://github.com/signup">create an account</ExternalAnchor>.
                Below, <code>&lt;username&gt;</code> stands for your GitHub username.
              </p>
            </li>
            <li>
              <p>
                Open the <ExternalAnchor href={repositoryUrl}><code>{repository}</code></ExternalAnchor> repository.
              </p>
            </li>
            <li>
              <p>
                Choose <strong>Fork</strong> to copy the repository to your account,
                as <code>&lt;username&gt;/implicrypt.github.io</code>.
              </p>
            </li>
            <li>
              <p>Clone your fork and install the dependencies. You need Node.js 24 or newer.</p>
              <pre><code>{'git clone https://github.com/<username>/implicrypt.github.io.git\ncd implicrypt.github.io\nnpm ci'}</code></pre>
            </li>
            <li>
              <p>
                Make your changes. Each concept, implication and separation is a JSON file
                in <code>data/concepts/</code>, <code>data/implications/</code> or <code>data/separations/</code>,
                named after its <code>id</code>. The ID of a result is built from its premises, its conclusion, the
                surname of the first author and the year, as the{' '}
                <ExternalAnchor href={`${contributionGuide}#record-ids`}>contribution guide</ExternalAnchor> explains.
                The graph, the BibTeX entries and the figures are all generated from these records, so you only edit
                the records. Check them with <code>npm run validate:data</code>.
              </p>
            </li>
            <li>
              <p>
                Commit your changes with a message that follows{' '}
                <ExternalAnchor href="https://www.conventionalcommits.org/">Conventional Commits</ExternalAnchor>.
              </p>
              <pre><code>{'git add data\ngit commit -m "feat(data): add <your result>"'}</code></pre>
            </li>
            <li>
              <p>Push the commit to your fork.</p>
              <pre><code>git push</code></pre>
            </li>
            <li>
              <p>
                Open your fork on GitHub and choose <strong>Contribute</strong>, then <strong>Open pull
                request</strong>. Say where the paper proves the result.
              </p>
            </li>
          </ol>
          <p>
            Add yourself to <code>CONTRIBUTORS.md</code> in the same pull request. Once it is merged, you can delete your
            fork from its <strong>Settings</strong>, or{' '}
            <ExternalAnchor href="https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/working-with-forks/syncing-a-fork">
              sync it
            </ExternalAnchor>{' '}
            before your next pull request. To work in the browser instead, follow the{' '}
            <ExternalAnchor href={`${contributionGuide}#submit-a-result-through-github`}>steps for GitHub’s web
            editor</ExternalAnchor> in the contribution guide.
          </p>
        </Section>

        <Section id="repository-title" title="Understanding the repository">
          <p>
            The catalog and the site share one repository,{' '}
            <ExternalAnchor href={repositoryUrl}><code>{repository}</code></ExternalAnchor>. Every push
            to <code>main</code> rebuilds and publishes the site.
          </p>
          <p>
            If you only need the data, read the JSON records in <code>data/</code>, released under the MIT License
            with the rest of the project. In the graph, <strong>Export</strong> copies or downloads the BibTeX entries
            of the visible results and downloads the figure as SVG or TikZ.
          </p>
          <p>
            Corrections go to the records in <code>data/concepts/</code>, <code>data/implications/</code>{' '}
            and <code>data/separations/</code>. The rest of the repository holds the JSON Schemas of the records, the
            site, the tools that validate the catalog and check the paper links, and the tests.
          </p>
        </Section>

        <footer className="about-footer">
          <p>
            ImpliCrypt is released under the{' '}
            <ExternalAnchor href={`${repositoryUrl}/blob/main/LICENSE`}>MIT License</ExternalAnchor>. The packages
            bundled with the site keep their own licenses, listed
            in <a href="third-party-licenses.txt">third-party-licenses.txt</a>.
          </p>
        </footer>
      </main>
    </div>
  )
}
