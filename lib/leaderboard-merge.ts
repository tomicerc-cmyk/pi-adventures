export interface LeaderboardRow {
  id?: string
  name: string
  score: number
  date: string
  pi_username?: string
  best_time?: number
  selected_hero?: string
}

/** Ensures the player's latest best appears in the list (used right after save). */
export function mergePlayerBestIntoLeaderboard(
  entries: LeaderboardRow[],
  opts: { piUsername?: string; displayName: string; score: number }
): LeaderboardRow[] {
  const key = opts.piUsername ?? opts.displayName
  const idx = entries.findIndex(
    (e) =>
      (opts.piUsername != null && e.pi_username === opts.piUsername) ||
      e.pi_username === key ||
      e.name === opts.displayName ||
      e.name === opts.piUsername
  )

  const row: LeaderboardRow = {
    id: idx >= 0 ? entries[idx].id : undefined,
    name: opts.displayName,
    pi_username: opts.piUsername ?? key,
    score: opts.score,
    date: new Date().toLocaleDateString(),
    best_time: idx >= 0 ? entries[idx].best_time : undefined,
    selected_hero: idx >= 0 ? entries[idx].selected_hero : undefined,
  }

  let next: LeaderboardRow[]
  if (idx >= 0) {
    next = entries.map((e, i) =>
      i === idx ? { ...e, ...row, score: Math.max(e.score, opts.score) } : e
    )
  } else {
    next = [...entries, row]
  }

  return [...next].sort((a, b) => b.score - a.score).slice(0, 10)
}
