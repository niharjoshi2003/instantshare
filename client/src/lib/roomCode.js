// Room codes look like `wolf-river-42`. The segments are variable length, so the
// separators can't be placed by position the way a card number's spaces can.
// Instead we watch for a segment matching a known word — the server's lists are
// prefix-free, so the moment the typed letters spell a whole word, that segment
// is unambiguously finished and we can insert the dash for the user.

const MAX_WORD = 12;
const COMPLETE = /^[a-z]+-[a-z]+-\d{2}$/;

// A code sitting inside other text, e.g. "join wolf-river-42 now".
const LOOSE_CODE = /[a-z]{2,}[-\s_]+[a-z]{2,}[-\s_]+\d{1,2}/;

const isLetter = (ch) => ch >= 'a' && ch <= 'z';
const isDigit = (ch) => ch >= '0' && ch <= '9';

/**
 * Normalise anything the user types or pastes into `word-word-nn`.
 * Any non-alphanumeric character counts as a separator, so "WOLF RIVER 42",
 * "wolf_river_42" and "wolfriver42" all converge on the same result.
 *
 * @param trailing append the separator once a segment completes, so the user
 *   sees the dash appear. Suppressed while deleting, otherwise backspace would
 *   fight the formatter over the same character.
 */
export function buildCode(raw, adjectives = [], nouns = [], { trailing = true } = {}) {
  const done = [];
  let current = '';

  const close = () => {
    if (current) {
      done.push(current);
      current = '';
    }
  };

  for (const ch of String(raw ?? '').toLowerCase()) {
    const onNumber = done.length === 2;
    if (done.length > 2 || (onNumber && current.length >= 2)) break;

    if (!isLetter(ch) && !isDigit(ch)) {
      close();
      continue;
    }

    if (isDigit(ch)) {
      if (/[a-z]/.test(current)) close(); // letters then digits ends a word
      current += ch;
      continue;
    }

    if (onNumber) continue; // the last segment is numeric only
    if (/\d/.test(current)) close();
    if (current.length >= MAX_WORD) continue;

    current += ch;

    const list = done.length === 0 ? adjectives : nouns;
    if (list && list.includes(current)) close();
  }

  const parts = current ? [...done, current] : [...done];
  let out = parts.slice(0, 3).join('-');

  if (trailing && !current && done.length > 0 && done.length < 3) out += '-';

  return out;
}

export function isCompleteCode(code) {
  return COMPLETE.test(String(code ?? ''));
}

/**
 * Pull a room code out of arbitrary pasted text (a chat message, a link).
 * Returns null when there's nothing code-shaped in it.
 */
export function extractCode(text, adjectives = [], nouns = []) {
  const source = String(text ?? '').toLowerCase();

  const loose = source.match(LOOSE_CODE);
  if (loose) {
    const code = buildCode(loose[0], adjectives, nouns, { trailing: false });
    if (isCompleteCode(code)) return code;
  }

  // Also accept a bare, separator-free code such as "wolfriver42".
  const direct = buildCode(source, adjectives, nouns, { trailing: false });
  return isCompleteCode(direct) ? direct : null;
}

/** Where the caret should land after reformatting, counted in real characters. */
export function caretAfterFormat(formatted, alphanumericsBefore) {
  let seen = 0;
  let pos = 0;
  while (pos < formatted.length && seen < alphanumericsBefore) {
    if (/[a-z0-9]/i.test(formatted[pos])) seen++;
    pos++;
  }
  return pos;
}
