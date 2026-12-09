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

  <p>
    <a href="https://implicrypt.github.io/"><img src="https://img.shields.io/badge/%E2%96%B6%EF%B8%8F%20Try%20ImpliCrypt%20online-implicrypt.github.io-8aa66b?style=for-the-badge" alt="Try ImpliCrypt online"></a>
  </p>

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

ImpliCrypt is a static, client-side reference for how cryptographic assumptions and primitives imply one another, and for the separations that show where no construction of a given kind can lead. The catalog contains one JSON record per concept, implication or separation. Each result states its conditions and cites the paper and the theorem, section or page that proves it.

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

Contributions are welcome, whether a new concept, a new implication or separation, a correction to a condition or citation, or an improvement to the interface.

To add a result:

1. Add a JSON record to `data/implications/`, to `data/separations/` for a separation, or to `data/concepts/` for a new concept. Name the file after its lowercase, hyphen-separated `id`.
2. Run `npm run validate:data`, or let CI validate the pull request.
3. Open a pull request and say where the paper proves the result.

Reviewers check that:

- every premise required jointly for the conclusion is listed in the same record;
- each direction of an equivalence is a separate record with its own proof reference;
- the paper is linked over HTTPS and `paper.locator` gives the theorem, section or page;
- a separation names the class of reductions the paper rules out;
- existing concept IDs are reused where the definitions agree.

The [Suggest a result](https://implicrypt.github.io/#/suggest) form writes the record for you and opens it on GitHub, and **Suggest a correction** in the graph details does the same for an existing result. You can also submit a result entirely through GitHub’s web editor. See [CONTRIBUTING.md](CONTRIBUTING.md) for the step-by-step guide, JSON examples and full review criteria. Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/).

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

`npm run build` writes the name, version, license, source repository and license text of every bundled package to `dist/third-party-licenses.txt`. The file is published with the site.
