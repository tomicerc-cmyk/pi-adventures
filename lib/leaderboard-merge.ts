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
  const username = (opts.piUsername ?? opts.displayName).trim()
  const idx = entries.findIndex(
    (e) => e.pi_username === username || e.name === username || e.name === opts.displayName
  )

  const row: LeaderboardRow = {
    id: idx >= 0 ? entries[idx].id : undefined,
    name: username,
    pi_username: username,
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
