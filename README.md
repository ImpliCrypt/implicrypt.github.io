# CryptoAtlas

CryptoAtlas is an interactive reference for implications between cryptographic primitives and assumptions. Each implication links to the paper or section that proves it.

## Run locally

Use Node.js 24 or newer.

```sh
npm ci
npm run dev
```

Open the URL Vite prints. To check the catalog and build the static site, run `npm run build`. Vite writes the output to `dist/`. Use `npm run preview` to serve that build locally.

## Explore the graph

Search for a concept by name or acronym and select it to see its direct implications. Use **Focus** to follow incoming or outgoing paths. A goal with multiple premises is connected through **AND**. When following outgoing paths, **Also required** marks a premise displayed for context. Open any result to inspect its conditions and proof reference.

The two edges linking pseudorandom generators and one-way functions represent the equivalence stated by [Håstad, Impagliazzo, Levin and Luby](https://johanhastad.se/prgfromowf.pdf). The edge from pseudorandom generators to one-way functions links to [Goldreich’s explicit proof of that direction](https://www.wisdom.weizmann.ac.il/~oded/PSX/foc-sur04c.pdf#page=16).

## Contribute

The catalog lives in the repository as one JSON file per concept or implication. See [CONTRIBUTING.md](CONTRIBUTING.md) to add a result using GitHub’s web editor or a local checkout.
