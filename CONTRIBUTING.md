# Contributing to ImpliCrypt

## Suggest a result with the form

The [Suggest a result](https://implicrypt.github.io/#/suggest) form is the quickest way to propose a result. Choose the premises and the conclusion from the catalog, then enter the statement and the proof reference. The form checks every field against the rules below and shows the JSON record as you type. **Open on GitHub** opens the new file in `data/implications/` with its name and contents filled in. Commit it to a new branch and open a pull request.

To correct a result, select its arrow in the graph and choose **Suggest a correction**. The form loads the record. When you submit, it copies the corrected JSON and links to the file in GitHub’s editor, where you replace the contents.

The form offers only concepts that are already in the catalog. To add a concept, or to write the record yourself, follow the steps below.

## Submit a result through GitHub

1. Open `data/concepts/` and find the IDs of the premises and conclusion. The ID is the filename without `.json`.
2. In `data/implications/`, choose **Add file** then **Create new file**. Use a short lowercase, hyphen-separated filename and put the same ID in the JSON.
3. Copy the example below and replace the values with your result. List every required premise in `premises`. Each listed premise must hold for the cited implication.
4. Choose **Commit changes** and create a branch. If you have read-only access, GitHub will prompt you to make a fork. Open a pull request and mention where the paper proves the result.
5. Check the validation output in the pull request. If you are working locally, run `npm ci` once and then `npm run validate:data` before committing.

Use [GitHub’s file creation guide](https://docs.github.com/en/repositories/working-with-files/managing-files/creating-new-files) for screenshots of the web workflow.

## Implication example

This record already exists. Copy its structure and use a new ID when adding a result.

```json
{
  "id": "ddh-and-uowhf-to-ind-cca2",
  "premises": ["ddh", "uowhf"],
  "conclusion": "ind-cca2-pke",
  "statement": "The basic Cramer–Shoup construction achieves adaptive chosen-ciphertext security when DDH is hard in the underlying group and the scheme uses a suitable universal one-way hash family.",
  "paper": {
    "title": "A Practical Public Key Cryptosystem Provably Secure Against Adaptive Chosen Ciphertext Attack",
    "authors": ["Ronald Cramer", "Victor Shoup"],
    "year": 1998,
    "url": "https://people.csail.mit.edu/alinush/6.857-spring-2015/papers/cramer-shoup.pdf",
    "locator": "Theorem 1 (the basic construction)",
    "type": "inproceedings",
    "venue": "Advances in Cryptology — CRYPTO ’98",
    "doi": "10.1007/BFb0055717",
    "pages": "13–25"
  }
}
```

The last four `paper` fields are optional and feed the BibTeX export. `type` is `article`, `inproceedings`, `book`, `techreport` or `misc`. `venue` is the journal, the proceedings, the publisher or the institution, matching the type. Give `doi` without the `https://doi.org/` prefix, and leave it out when `url` is already a DOI link. Without a `type`, the export writes a `@misc` entry.

## Results in an idealized model

If the proof models a hash function as a random oracle, add `"model": "random-oracle"` after `statement` and say so in the statement too. The graph marks these results with a **ROM** badge, and readers can hide them in **Display**. Leave the field out for standard-model proofs.

```json
{
  "id": "rsa-to-euf-cma-signature",
  "premises": ["rsa"],
  "conclusion": "euf-cma-signature",
  "statement": "In the random oracle model, RSA full-domain-hash signatures are existentially unforgeable under adaptive chosen-message attack if the RSA problem is hard.",
  "model": "random-oracle",
  "paper": { "…": "…" }
}
```

## Machine-checked proofs

If a peer-reviewed paper verifies the same claim in a proof assistant, add a `mechanization` object after `paper`. The graph marks these results with a check seal on the result arrow and lists the formal proof in the details.

```json
"mechanization": {
  "tool": "EasyCrypt",
  "paper": {
    "title": "Computer-Aided Security Proofs for the Working Cryptographer",
    "authors": ["Gilles Barthe", "Benjamin Grégoire", "Sylvain Heraud", "Santiago Zanella Béguelin"],
    "year": 2011,
    "url": "https://doi.org/10.1007/978-3-642-22792-9_5",
    "locator": "Section 4, Theorem 1"
  },
  "artifact": "https://github.com/EasyCrypt/easycrypt/tree/main/examples/cramer-shoup",
  "scope": "The hash function is assumed target-collision-resistant, which is universal one-way hashing."
}
```

`tool` is one of `CertiCrypt`, `EasyCrypt`, `CryptHOL`, `SSProve`, `FCF`, `Coq`, `Isabelle/HOL` or `Lean`. `artifact` links to the formal development and is optional. Use `scope` for restrictions of the formal theorem, such as message length, admitted axioms or an abstract instantiation.

Add the field only when the formal theorem implies the statement of the record, with the same premises, security notion and model. A formalization of a different construction or a stronger assumption does not qualify. Preprints that have not appeared at a peer-reviewed venue do not qualify either.

## Adding a concept

When a concept is missing, add a file under `data/concepts/` in the same pull request. Specify its security notion where relevant and choose `primitive` or `assumption` for `kind`. Acronyms and alternate names can go in the optional `aliases` array.

```json
{
  "id": "prg",
  "name": "Pseudorandom generators",
  "kind": "primitive",
  "description": "An efficient deterministic algorithm that stretches a short uniform seed into a longer string computationally indistinguishable from a uniform string of the same length.",
  "aliases": ["PRG"]
}
```

An assumption also states its security against quantum adversaries in `quantum`. Use `"broken-by-shor"` when Shor's algorithm solves the problem in polynomial time, as for factoring and discrete logarithms, and `"believed-secure"` when no efficient quantum attack is known, as for LWE. Readers can hide the quantum-vulnerable assumptions, and every result that uses them, in **Display**. Primitives leave the field out.

```json
{
  "id": "ddh",
  "name": "Decisional Diffie–Hellman",
  "kind": "assumption",
  "quantum": "broken-by-shor",
  "description": "In an efficiently sampled group of the appropriate order, a Diffie–Hellman tuple is computationally indistinguishable from one with an independent random last element.",
  "aliases": ["DDH"]
}
```

## What reviewers check

- The premises suffice jointly for the conclusion in the cited proof. State any restrictions on the parameters, security notion or adversary model.
- The HTTPS link leads to the paper or its publisher’s record. Give the theorem, section or page where the proof appears.
- The bibliographic fields, when present, match the publisher’s record of the cited version.
- Results that rely on a random oracle set `"model": "random-oracle"`.
- Every assumption sets `quantum`, and `"broken-by-shor"` matches a known polynomial-time quantum attack.
- A `mechanization` cites a peer-reviewed paper whose formal theorem matches the record, and its `scope` states any restrictions.
- The change uses existing concept IDs where the definitions agree. Create a separate concept for a materially different security notion.
- Submit each direction of an equivalence as its own result, with a proof reference for that direction.

The JSON Schemas are in [data/schema](data/schema/). Automated checks verify structure and references. Reviewers verify the claim against the paper.

## License

By contributing, you agree that your contribution is released under the project’s [MIT License](LICENSE).
