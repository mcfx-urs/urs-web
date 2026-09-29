// Typo- and word-order-tolerant ranking for short candidate lists (tag
// autocomplete). Port of urs-android's FuzzyMatch: each whitespace/-/_
// separated query token must approximately occur somewhere in the
// candidate, within an edit-distance budget that grows with token length.
// Results are ordered by total edit distance, then prefix matches first,
// then alphabetically.

function tolerance(tokenLength: number): number {
  if (tokenLength <= 3) return 0
  if (tokenLength <= 6) return 1
  return 2
}

// Minimum edit distance between token and any substring of text (Sellers'
// approximate substring matching): the first DP row is all zeros, so a
// match may start anywhere in the text.
function substringDistance(token: string, text: string): number {
  let column = Array.from({ length: token.length + 1 }, (_, i) => i)
  let best = column[token.length]
  for (const c of text) {
    const next = new Array<number>(token.length + 1).fill(0)
    for (let i = 1; i <= token.length; i++) {
      const substitution = column[i - 1] + (token[i - 1] === c ? 0 : 1)
      next[i] = Math.min(substitution, column[i] + 1, next[i - 1] + 1)
    }
    column = next
    best = Math.min(best, column[token.length])
  }
  return best
}

export function fuzzyRank(candidates: string[], query: string, limit = Infinity): string[] {
  const normalizedQuery = query.trim().toLowerCase()
  const tokens = normalizedQuery.split(/[\s_-]+/).filter(Boolean)
  if (tokens.length === 0) return []

  const scored: { name: string; distance: number; prefix: boolean }[] = []
  for (const name of candidates) {
    const lower = name.toLowerCase()
    let total = 0
    let matches = true
    for (const token of tokens) {
      const distance = substringDistance(token, lower)
      if (distance > tolerance(token.length)) {
        matches = false
        break
      }
      total += distance
    }
    if (matches) scored.push({ name, distance: total, prefix: lower.startsWith(normalizedQuery) })
  }

  scored.sort((a, b) => {
    if (a.distance !== b.distance) return a.distance - b.distance
    if (a.prefix !== b.prefix) return a.prefix ? -1 : 1
    return a.name < b.name ? -1 : a.name > b.name ? 1 : 0
  })
  return scored.slice(0, limit).map((s) => s.name)
}
