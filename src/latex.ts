// Text for LaTeX and BibTeX. Accented letters become accent macros, so the output also works with
// classic BibTeX and pdfLaTeX, which sort and capitalize ASCII only.

const specials: Record<string, string> = {
  '\\': '\\textbackslash{}',
  '{': '\\{',
  '}': '\\}',
  '&': '\\&',
  '%': '\\%',
  '$': '\\$',
  '#': '\\#',
  '_': '\\_',
  '~': '\\textasciitilde{}',
  '^': '\\textasciicircum{}',
  '–': '--',
  '—': '---',
  '‘': '`',
  '’': "'",
  '“': '``',
  '”': "''",
  ' ': '~',
  ß: '{\\ss}',
  ø: '{\\o}',
  Ø: '{\\O}',
  æ: '{\\ae}',
  Æ: '{\\AE}',
  œ: '{\\oe}',
  Œ: '{\\OE}',
  ł: '{\\l}',
  Ł: '{\\L}',
  ı: '{\\i}',
}

// Combining marks and the accent macros that produce them. Letter macros need a space before their argument.
const accents: Record<string, string> = {
  '̀': '\\`',
  '́': "\\'",
  '̂': '\\^',
  '̃': '\\~',
  '̄': '\\=',
  '̆': '\\u ',
  '̇': '\\.',
  '̈': '\\"',
  '̊': '\\r ',
  '̋': '\\H ',
  '̌': '\\v ',
  '̧': '\\c ',
  '̨': '\\k ',
}

function escapeCharacter(character: string) {
  const special = specials[character]
  if (special !== undefined) return special
  if (character.charCodeAt(0) < 0x80) return character

  const [base, ...marks] = [...character.normalize('NFD')]
  if (!marks.length || !/^[A-Za-z]$/.test(base) || !marks.every((mark) => mark in accents)) return character
  // Accents sit on a dotless i or j, as LaTeX expects.
  const letter = base === 'i' ? '\\i' : base === 'j' ? '\\j' : base
  return `{${marks.reduceRight((inner, mark) => `${accents[mark]}${inner}`, letter)}}`
}

/** Escapes text for LaTeX and BibTeX. */
export function escapeLatex(text: string) {
  return [...text.normalize('NFC')].map(escapeCharacter).join('')
}

/**
 * Escapes a title and braces the words whose capitals must survive sentence-case bibliography styles,
 * such as acronyms (`RSA`), names with inner capitals (`McEliece`) and hyphenated names (`Diffie–Hellman`).
 */
export function escapeTitle(title: string) {
  return title.split(/(\s+)/).map((word) => {
    const escaped = escapeLatex(word)
    return /^\P{L}*\p{L}.*\p{Lu}/u.test(word) ? `{${escaped}}` : escaped
  }).join('')
}

/** Folds a name to lowercase ASCII letters, for citation keys and file names. */
export function asciiLetters(text: string) {
  return text.normalize('NFKD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss').replace(/[øØ]/g, 'o')
    .replace(/[łŁ]/g, 'l').toLowerCase().replace(/[^a-z]/g, '')
}
