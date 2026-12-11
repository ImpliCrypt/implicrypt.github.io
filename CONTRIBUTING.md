# Contributing to ImpliCrypt

## Suggest a result with the form

The [Suggest a result](https://implicrypt.github.io/#/suggest) form is the quickest way to propose a result. Choose whether it is an implication or a separation, choose the premises and the conclusion from the catalog, then enter the statement and the proof reference. For the reference, paste the paper’s BibTeX entry from its publisher, DBLP or Google Scholar, and add a link and the theorem, section or page of the proof. The form takes the title, authors, year, venue, DOI and pages from the entry and writes each author first name first, so `Cramer, Ronald` becomes `Ronald Cramer`. When you leave the link empty, the form uses the `url` or `doi` of the entry. The form builds the record ID from the premises, conclusion, first author and year, as described in [Record IDs](#record-ids), checks every field against the rules below and shows the JSON record as you type. **Open on GitHub** opens the new file in `data/implications/` or `data/separations/` with its name and contents filled in. Commit it to a new branch and open a pull request.

To correct a result, select its arrow in the graph and choose **Suggest a correction**. The form loads the record. When you submit, it copies the corrected JSON and links to the file in GitHub’s editor, where you replace the contents. If the correction changes the premises, the conclusion, the first author or the year, the ID changes too, and you also rename the file in the editor.

The form offers only concepts that are already in the catalog. To add a concept, or to write the record yourself, follow the steps below.

## Submit a result through GitHub

1. Open `data/concepts/` and find the IDs of the premises and conclusion. The ID is the filename without `.json`.
2. In `data/implications/`, choose **Add file** then **Create new file**. Build the ID as described in [Record IDs](#record-ids), use it as the filename with `.json` and put the same ID in the JSON.
3. Copy the example below and replace the values with your result. List every required premise in `premises`. Each listed premise must hold for the cited implication.
4. Choose **Commit changes** and create a branch. If you have read-only access, GitHub will prompt you to make a fork. Open a pull request and mention where the paper proves the result.
5. Check the validation output in the pull request. If you are working locally, run `npm ci` once and then `npm run validate:data` before committing.

Use [GitHub’s file creation guide](https://docs.github.com/en/repositories/working-with-files/managing-files/creating-new-files) for screenshots of the web workflow.

## Implication example

This record already exists. Copy its structure and build the ID of your result as described below.

## Record IDs

Every implication and separation has an ID built from its record, so two contributors adding the same result choose the same ID and two different results never share one. Join, with hyphens:

1. the premise IDs in alphabetical order, separated by `and`;
2. `to` for an implication, or `not-to` for a separation;
3. the conclusion ID;
4. the last word of the first author's name, in lowercase ASCII letters, so `Johan Håstad` gives `hastad`;
5. the year of the paper.

For example, `ddh-and-uowhf-to-ind-cca2-pke-cramer-1998` and `owf-not-to-crhf-simon-1998`. If another result already has the ID, because the same first author proved it with other premises or another technique in the same year, add `-b`, then `-c`, and so on. The form builds the ID for you, and `npm run validate:data` rejects an ID that does not follow these rules.

```json
{
  "id": "ddh-and-uowhf-to-ind-cca2-pke-cramer-1998",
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

If the proof models a hash function as a random oracle, add `"model": "random-oracle"` after `statement` and leave the model out of the statement. The details show it above the statement, the graph marks these results with a **ROM** badge, and readers can hide them in **Display**. Leave the field out for standard-model proofs.

```json
{
  "id": "rsa-to-euf-cma-signature-bellare-1996",
  "premises": ["rsa"],
  "conclusion": "euf-cma-signature",
  "statement": "RSA full-domain-hash signatures are existentially unforgeable under adaptive chosen-message attack if the RSA problem is hard.",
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

## Separations

A separation records that the premises, even together, do not imply the conclusion through a given class of reductions, such as the result that collision-resistant hash functions have no black-box construction from one-way permutations. Add it to `data/separations/` with an ID of the form `<premises>-not-to-<conclusion>-<surname>-<year>`, such as `owf-not-to-crhf-simon-1998`. The graph draws it as a dashed, struck arrow that Focus never follows, and readers can hide separations in **Display**.

```json
{
  "id": "ind-cpa-pke-not-to-trapdoor-permutation-gertner-2001",
  "premises": ["ind-cpa-pke"],
  "conclusion": "trapdoor-permutation",
  "statement": "Poly-to-one trapdoor functions cannot be built from semantically secure public-key encryption, which is equivalent to trapdoor predicates. Trapdoor permutations are one-to-one trapdoor functions, so they cannot be built from IND-CPA public-key encryption either.",
  "reduction": "fully-black-box",
  "paper": { "…": "…" }
}
```

`reduction` names the class of reductions the paper rules out, after Reingold, Trevisan and Vadhan, [“Notions of Reducibility between Cryptographic Primitives”](https://doi.org/10.1007/978-3-540-24638-1_1) (TCC 2004). Each class contains the one before it, so ruling out a later class is a stronger claim:

- `fully-black-box`: constructions that use the premise only as a black box, with a security proof that uses the adversary only as a black box.
- `semi-black-box`: constructions that use the premise only as a black box, with any security proof.
- `relativizing`: every proof that relativizes, shown by an oracle relative to which the premise holds and the conclusion fails.

Give the strongest class the cited theorem proves. When the paper does not say which class it rules out, use `fully-black-box`, the weakest claim. The details show the class above the statement, so the statement does not repeat it. Separations have no `model` and no `mechanization`.

A separation often transfers: one from a stronger premise also holds for a weaker one, and one to a weaker conclusion also holds for a stronger one. For example, a separation of one-way permutations from collision-resistant hashing also separates one-way functions from it. Use an existing concept for such a corollary only when the statement says what the paper separates and why the record follows.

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
- A separation’s `reduction` matches the class the cited theorem rules out, and its statement says so when the record is a corollary for a weaker premise or a stronger conclusion.
- An implication and a separation between the same concepts can both stand only when the implication uses a technique the separation does not cover, such as a non-black-box construction or an idealized model, and its statement or its `model` says so.

The JSON Schemas are in [data/schema](data/schema/). Automated checks verify structure and references. Reviewers verify the claim against the paper.

## License

By contributing, you agree that your contribution is released under the project’s [MIT License](LICENSE).
