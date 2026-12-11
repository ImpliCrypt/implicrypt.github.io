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

// The reverse of `escapeLatex`, for text read from BibTeX entries.
const accentMarks: Record<string, string> = Object.fromEntries(
  Object.entries(accents).map(([mark, macro]) => [macro.slice(1).trim(), mark]),
)

const letterMacros: Record<string, string> = {
  ss: 'ß', o: 'ø', O: 'Ø', ae: 'æ', AE: 'Æ', oe: 'œ', OE: 'Œ', l: 'ł', L: 'Ł', i: 'ı', j: 'ȷ', aa: 'å', AA: 'Å',
  textbackslash: '\\', textasciitilde: '~', textasciicircum: '^', textendash: '–', textemdash: '—',
  textquoteleft: '‘', textquoteright: '’', textquotedblleft: '“', textquotedblright: '”', textunderscore: '_',
  textbar: '|', textless: '<', textgreater: '>', textdollar: '$', textsterling: '£', textperiodcentered: '·',
  dag: '†', ddag: '‡', S: '§', P: '¶', copyright: '©', textregistered: '®', ldots: '…', dots: '…', textellipsis: '…',
}

/** Puts a combining mark right after the first letter of `text`, as the outermost accent macro of `escapeLatex`. */
function accented(text: string, mark: string) {
  const [first = '', ...rest] = [...text.normalize('NFD')]
  const base = first === 'ı' ? 'i' : first === 'ȷ' ? 'j' : first
  return `${base}${mark}${rest.join('')}`
}

/**
 * Decodes the LaTeX of a BibTeX field into plain Unicode text: accent and letter macros, escaped specials, dashes
 * and quotes. It drops braces, math shifts and the names of formatting macros such as `\emph`, keeping their text.
 */
export function unescapeLatex(text: string) {
  let index = 0

  function group() {
    // `index` is just past the opening brace.
    let output = ''
    while (index < text.length && text[index] !== '}') output += token()
    index++
    return output
  }

  /** The argument of an accent macro: a group, a macro or a single character. */
  function argument() {
    if (text[index] === '{') {
      index++
      return group()
    }
    if (text[index] === '\\') return token()
    return text[index++] ?? ''
  }

  function macro() {
    // `index` is just past the backslash.
    const name = /^[A-Za-z]+/.exec(text.slice(index))?.[0]
    if (!name) {
      const symbol = text[index++] ?? ''
      if (symbol in accentMarks) return accented(argument(), accentMarks[symbol])
      return /\s/.test(symbol) || symbol === '\\' ? ' ' : symbol
    }
    index += name.length
    const skipped = /^\s*/.exec(text.slice(index))![0].length
    if (name in accentMarks) {
      index += skipped
      return accented(argument(), accentMarks[name])
    }
    const letter = letterMacros[name]
    if (letter !== undefined) {
      index += skipped
      // `\ss{}` and `\textbackslash{}` end with an empty group.
      if (text.startsWith('{}', index)) index += 2
      return letter
    }
    // A formatting macro such as `\emph{…}` keeps its argument, and an unknown one keeps its name.
    index += skipped
    return text[index] === '{' ? '' : `${name}${skipped ? ' ' : ''}`
  }

  function token(): string {
    const character = text[index++]
    switch (character) {
      case '\\': return macro()
      case '{': return group()
      case '}': case '$': return ''
      case '~': return ' '
      case '-': {
        const dashes = /^-*/.exec(text.slice(index))![0].length
        index += Math.min(dashes, 2)
        return dashes >= 2 ? '—' : dashes === 1 ? '–' : '-'
      }
      case '`':
        if (text[index] === '`') return index++, '“'
        return '‘'
      case '\'':
        if (text[index] === '\'') return index++, '”'
        return '’'
      default: return character
    }
  }

  let output = ''
  while (index < text.length) output += token()
  return output.replace(/\s+/g, ' ').trim().normalize('NFC')
}
