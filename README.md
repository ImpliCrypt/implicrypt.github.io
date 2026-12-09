<div align="center">
  <img src="public/favicon.svg" alt="ImpliCrypt logo" width="96" height="96">
  <h1>ImpliCrypt</h1>
  <p><strong>An interactive map of implications between cryptographic primitives and assumptions.<br>Each implication links to the proof behind it.</strong></p>

  <p>
    <a href="https://github.com/ImpliCrypt/implicrypt.github.io/actions/workflows/ci.yml"><img src="https://github.com/ImpliCrypt/implicrypt.github.io/actions/workflows/ci.yml/badge.svg" alt="CI status"></a>
    <img src="https://img.shields.io/badge/node-%E2%89%A524-5fa04e?logo=nodedotjs&logoColor=white" alt="Node.js 24 or newer">
    <img src="https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=black" alt="React 19">
    <img src="https://img.shields.io/badge/TypeScript-5.9-3178c6?logo=typescript&logoColor=white" alt="TypeScript 5.9">
    <img src="https://img.shields.io/badge/Vite-7-646cff?logo=vite&logoColor=white" alt="Vite 7">
  </p>

  <p><a href="https://implicrypt.github.io/"><strong>Open ImpliCrypt</strong></a></p>

  <p>
    <a href="#overview">Overview</a> ·
    <a href="#getting-started">Getting started</a> ·
    <a href="#contributing">Contributing</a> ·
    <a href="#contributors">Contributors</a> ·
    <a href="#ai-disclaimer">AI disclaimer</a> ·
    <a href="#license">License</a> ·
    <a href="https://github.com/ImpliCrypt/implicrypt.github.io/issues">Report an issue</a>
  </p>
</div>

## Overview

ImpliCrypt is a static, client-side reference for how cryptographic assumptions and primitives imply one another. The catalog contains one JSON record per concept or implication. Each implication states its conditions and cites the paper and the theorem, section or page that proves it.

### Sharing, citing and exporting a view

The address of the graph page records the current view: the focus concept, direction and depth, the Display settings and the selected concept or result, for example `#/graph?focus=owf&dir=outgoing&depth=2`. Copy it from the address bar or from **Export → Copy link to this view** to send someone the same view.

The **Export** menu also provides:

- **Copy BibTeX** and **Download .bib**, with one entry for each paper cited by the visible results, including papers with machine-checked proofs. A comment above each entry lists the results it supports and their locators. The details of a result offer **Copy BibTeX** for that result alone.
- **Download SVG**, a standalone vector drawing for slides, editors and web pages.
- **Download TikZ**, a LaTeX document that compiles with pdfLaTeX. Copy the `tikzpicture` between the marked lines into a paper that loads `tikz` with the `arrows.meta` library.

Exports draw the graph as it is laid out on the canvas, with the light theme colors. Turn on **Citation labels** in **Display** to include the citations on the arrows.

## Getting started

You need [Node.js](https://nodejs.org/) 24 or newer.

```sh
git clone https://github.com/ImpliCrypt/implicrypt.github.io.git
cd implicrypt.github.io
npm ci
npm run dev
```

Open the URL that Vite prints in the terminal.

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server on loopback. |
| `npm run validate:data` | Check catalog records against the JSON Schemas, IDs, concept references and proof URLs. |
| `npm run check:links` | Check that the paper and proof links in the catalog still respond. Needs network access. |
| `npm run typecheck` | Type-check the TypeScript sources and tests. |
| `npm run build` | Validate the catalog, type-check, and write the static site to `dist/`. |
| `npm run preview` | Serve the contents of `dist/` locally. |
| `npm test` | Run the unit and component tests with Vitest. Use `npm run test:watch` while editing. |
| `npm run test:e2e` | Build the site and run the Playwright end-to-end tests in Chromium at desktop and mobile sizes. Run `npx playwright install chromium` once first. |

CI runs the build, the unit and component tests, and the end-to-end tests on every push and pull request. A separate weekly workflow checks the paper links and opens an issue labeled `broken-links` when one stops working. Every push to `main` builds the site, runs the unit and component tests and publishes `dist/` to GitHub Pages at <https://implicrypt.github.io/>.

## Contributing

Contributions are welcome, whether a new concept, a new implication, a correction to a condition or citation, or an improvement to the interface.

To add a result:

1. Add a JSON record to `data/implications/` (or `data/concepts/` for a new concept). Name the file after its lowercase, hyphen-separated `id`.
2. Run `npm run validate:data`, or let CI validate the pull request.
3. Open a pull request and say where the paper proves the result.

Reviewers check that:

- every premise required jointly for the conclusion is listed in the same record;
- each direction of an equivalence is a separate record with its own proof reference;
- the paper is linked over HTTPS and `paper.locator` gives the theorem, section or page;
- existing concept IDs are reused where the definitions agree.

You can submit a result entirely through GitHub’s web editor. See [CONTRIBUTING.md](CONTRIBUTING.md) for the step-by-step guide, JSON examples and full review criteria. Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/).

## Contributors

- [Davide Carnemolla](https://github.com/Herbrant)
- [Francesco Migliaro](https://github.com/Pur2all)

Contributed to ImpliCrypt? Add yourself to this list in your pull request.

## AI disclaimer

ImpliCrypt is developed with the help of AI tools, which assist with writing the code and documentation. Every theoretical result in the catalog is verified by a human reviewer: each implication, including its premises, conditions and citation, is checked against the cited proof before it is added.

## License

ImpliCrypt is released under the [MIT License](LICENSE). This covers the source code and the catalog in `data/`.

The built site bundles third-party packages, unmodified, under their own licenses:

- [elkjs](https://github.com/kieler/elkjs), which lays out the graph, is offered under EPL-2.0 or GPL-3.0-or-later. ImpliCrypt uses it under the [Eclipse Public License 2.0](https://www.eclipse.org/legal/epl-2.0/). Its source code is available from its repository.
- The fonts from [Fontsource](https://fontsource.org/) (Fira Code, Fraunces, Lato and Roboto Flex) are under the [SIL Open Font License 1.1](https://openfontlicense.org/).
- The other libraries, including React, React Flow, React Router and Lucide, are under the MIT, ISC or BSD-3-Clause licenses.

`npm run build` writes the name, version, license, source repository and license text of every bundled package to `dist/third-party-licenses.txt`. Publish that file with the site. The home page links to it.
