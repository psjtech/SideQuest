// Small SQL helpers shared by the repositories.

// Turns search text into a pattern for `ILIKE $n ESCAPE '\'` that matches the
// text anywhere. % and _ are wildcards in LIKE, so they (and the escape
// character itself) are escaped: searching "100%" finds the text "100%"
// instead of everything that starts with "100".
export function likePattern(text) {
  return `%${text.replace(/[\\%_]/g, (ch) => "\\" + ch)}%`;
}
