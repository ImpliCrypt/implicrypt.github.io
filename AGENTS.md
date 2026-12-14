# Repository instructions

ImpliCrypt is a static, client-side reference for implications between cryptographic primitives and assumptions. It uses React, TypeScript, Vite, React Flow (`@xyflow/react`), and ELK Layered (`elkjs`). The JSON catalog is bundled at build time.

## Setup and checks

- Use Node.js 24 or newer. CI uses Node.js 24. Install dependencies with `npm ci`.
- Run `npm run dev` to start Vite on loopback. Open the URL printed in the terminal.
- For catalog changes, run `npm run validate:data`. For TypeScript changes, `npm run typecheck` provides a quick check.
- Run `npm run build` to validate the catalog, check TypeScript (sources and tests), and write the static build to `dist/`. Run `npm run preview` after building to serve that output locally.
- Run `npm test` for the Vitest unit and component tests in `tests/unit/` and `tests/components/`. Run `npm run test:e2e` for the Playwright tests in `tests/e2e/`; it builds the site first and needs `npx playwright install chromium` once.
- CI (`.github/workflows/ci.yml`) runs the build, `npm test`, and `npm run test:e2e` on every push and pull request. Add or update tests when changing traversal, layout, the validator, the link checker, or UI interactions.
- `.github/workflows/pages.yml` publishes the site to GitHub Pages at `https://implicrypt.github.io/` on every push to `main` and on demand. It runs the build and `npm test`, then deploys `dist/`. Keep `base: './'` in `vite.config.ts` and the hash router, so the build works at any path.
- `.github/workflows/links.yml` runs `scripts/check-links.ts` weekly and on demand, not on push, so third-party outages never block a change. It fails and opens or updates a `broken-links` issue when a paper or proof link returns 404 or 410, its host is gone, or its DOI or handle does not resolve, and closes the issue once every link works again. Run `npm run check:links` to check the links locally.
- For UI or graph changes, exercise the affected interactions in the browser. Check keyboard navigation and a narrow viewport when changing controls or layout.

## Where to make changes

- `data/concepts/`, `data/implications/` and `data/separations/` contain one JSON record per file. `src/catalog.ts` imports these files with Vite glob imports, so new records are picked up automatically.
- `data/schema/` defines the record shapes. `separation.schema.json` repeats the `$defs` of `implication.schema.json`, so each schema compiles alone. `scripts/validate-data.ts` checks those shapes, IDs (unique across concepts, implications and separations, and built by `resultId` for results), concept references, and proof URL format. Keep the schemas, the validator, the types in `src/model.ts`, the shared rules in `src/recordRules.ts`, and the form checks in `src/suggestion.ts` aligned when changing the data model. `src/model.ts` derives the paper type, proof tool and reduction class types from the lists in `src/recordRules.ts`, which also holds the DOI link parser, so add an allowed value to the list. `tests/unit/recordRules.test.ts` compares the shared rules with the schemas. `src/model.ts` does not load the catalog, so Node code such as `src/graph.ts` and the end-to-end fixtures can import it; `src/catalog.ts` re-exports it.
- `index.html` is the only HTML entry. `src/main.tsx` mounts a React Router hash router, and `src/routes.tsx` defines the lazily loaded pages (`#/` for the home page in `src/About.tsx`, `#/graph` for the graph, `#/suggest` for the Suggest a result form, `#/about` for the About page in `src/AboutPage.tsx`, linked from the header). The router owns the URL hash, so use `src/InPageLink.tsx` for links to in-page anchors instead of `href="#id"`. `src/Page.tsx` provides the skip link, header and tab title that the home, About and Suggest pages share. `src/GraphPage.tsx` owns search, selection, view settings, and the details panel. `src/styles.css` contains the shared and responsive styles.
- `scripts/third-party-licenses.ts` is a Vite build plugin that writes the license of every bundled npm package to `dist/third-party-licenses.txt`. Check the license of any new runtime dependency against the project's MIT License, and list notable ones in the License section of `README.md`.
- `scripts/contributors.ts` is a Vite plugin that reads the contributor count and the latest commit authors from the GitHub API, using `GITHUB_TOKEN` when set, and provides them to the home page as `virtual:contributors`. When GitHub cannot be reached, the build logs a warning and the Contributors section leaves out the count and the list. Tests never call the API, and `src/Contributors.tsx` takes the summary as a prop.
- `src/viewState.ts` keeps the view (focus, direction, depth, Display settings and selection) in the URL search parameters, so links reproduce it. Add new view settings there and keep their defaults out of the URL.
- `src/ExportMenu.tsx` offers the share link, BibTeX and figure exports. It and the Display menu use `DetailsMenu` in `src/menu.tsx`, which closes on Escape and on a press outside. `src/clipboard.tsx` holds the copy button and the file download that the menu, the details panel and the Suggest form share. `src/bibtex.ts` and `src/latex.ts` write the citations. `src/exportSvg.ts` and `src/exportTikz.ts` draw the laid-out graph from the layout data, not the DOM, with the palette in `src/exportStyle.ts`. Keep that palette in step with the light theme in `src/styles.css`.
- `src/SuggestPage.tsx` is the Suggest a result form, and `#/suggest?edit=<id>` loads a result for a correction. `src/suggestion.ts` holds its logic without React: the draft, the checks, the JSON record in the catalog's key order, and the GitHub links. A new result opens GitHub's new-file page with `filename` and `value` filled in. A correction, or a record too long for a link, copies the JSON and links to the file instead. The form offers only existing concepts, through the searchable picker in `src/ConceptCombobox.tsx`. `src/conceptSearch.ts` holds the concept matcher that the picker shares with the graph's concept index.
- `src/graph.ts` computes the visible subgraph. `src/layout.ts` converts it to React Flow nodes and edges using ELK Layered, which runs asynchronously. `src/GraphCanvas.tsx` renders those elements and handles canvas interaction.

## Catalog changes

- Follow [CONTRIBUTING.md](CONTRIBUTING.md) for record examples and citation guidance. Match each filename to its lowercase, hyphen-separated `id`. Implication and separation IDs are not chosen by hand: `resultId` in `src/recordRules.ts` builds them from the sorted premises, the conclusion, the first author's surname and the year (with a `-b`, `-c`… suffix only when the ID is already taken), the form shows the result, and the validator rejects any other ID. Reuse existing concept IDs when the definitions agree. Update all premise and conclusion references if a concept ID changes, and rename a result's file when a correction changes its ID.
- List every jointly required premise in a single implication and use a separate record for each proved direction of an equivalence.
- Check the claim against the cited proof. State applicable conditions on parameters, security notions, or adversary models. Link to the paper or its publisher record over HTTPS and give the theorem, section, or page in `paper.locator`. The automated validator checks the record and URL format. Verifying the proof is a separate review step.

## Graph behavior

- Keep random-oracle results marked. An implication with `"model": "random-oracle"` shows a **ROM** badge on its result arrow and in its details, and the **Random oracle results** display setting hides it.
- Keep separations distinct. A record in `data/separations/` draws a dashed arrow in the separation color, struck by a bar on its route, with its reduction class in the label and in its details. Focus never follows a separation: it shows one whose concepts are already visible, or one that starts or ends at the focused concept in the chosen direction, adding its other concepts. The **Separations** display setting hides them. In ELK, implications have a higher direction priority, so a separation that closes a cycle never reverses an implication.
- Keep machine-checked results marked. An implication with a `mechanization` shows a matcha-green check seal on its result arrow, inside the label pill or on the arrow itself when citation labels are off, and lists the formal proof in its details. Add a mechanization only when a peer-reviewed paper proves the same claim in a proof assistant.
- Keep the post-quantum filter direct. Every assumption sets `quantum`, and the **Quantum-vulnerable assumptions** display setting hides those with `"quantum": "broken-by-shor"` and every implication that uses one as a premise or conclusion. Primitives stay visible, because other results may still reach them.
- Preserve the meaning of joint premises. An implication with multiple premises displays an **AND** node, and a kind filter hides the implication if it excludes any premise or the conclusion.
- In outgoing focus, show the other premises as **Also required** when they are present only as context. Traverse through conclusions and preserve the direction and depth settings. Support cycles such as `owf` ↔ `prg`.
- For changes to traversal or layout, check a single-premise result and `ddh-and-uowhf-to-ind-cca2-pke-cramer-1998` in the relevant views. Check that selecting the AND node or any of its edges opens the same proof details. Check the pair `trapdoor-permutation-to-ind-cpa-pke-goldreich-2005` and `ind-cpa-pke-not-to-trapdoor-permutation-gertner-2001`, which draw as two curves.

## Working in the repository

- Check `git status --short` before editing, preserve existing user changes, and keep the diff focused on the request. Review `git diff --check` and the final diff before handing off.
- Make changes in source files or catalog records. Keep generated `dist/` output and installed `node_modules/` out of the diff.

## Git commits

- When the user asks for a commit, create it directly on `main`. Use the existing `main` branch and do not create another branch for the commit.
- Use the user's configured Git identity. Never include the assistant as an author or co-author, and never add a `Co-authored-by` trailer for the assistant.
- Follow Conventional Commits for every commit message. Start with `<type>(<optional scope>): <description>`, for example `docs: update contribution instructions`.
