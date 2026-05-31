import {
  formatCompletionTime,
  normalizeBestTimeToHundredths,
  sortLeaderboardEntries,
} from "@/lib/completion-time"

export interface LeaderboardRow {
  id?: string
  name: string
  score: number
  date: string
  pi_username?: string
  best_time?: number
  completion_time?: string
  created_at?: string
  selected_hero?: string
}

function withCompletionDisplay(row: LeaderboardRow): LeaderboardRow {
  const bestTime =
    row.best_time !== undefined && row.best_time !== null
      ? normalizeBestTimeToHundredths(row.best_time)
      : undefined
  return {
    ...row,
    best_time: bestTime,
    completion_time:
      bestTime !== undefined ? formatCompletionTime(bestTime) : row.completion_time,
  }
}

/** Ensures the player's latest best appears in the list (used right after save). */
export function mergePlayerBestIntoLeaderboard(
  entries: LeaderboardRow[],
  opts: {
    piUsername?: string
    displayName: string
    score: number
    best_time?: number
    created_at?: string
  }
): LeaderboardRow[] {
  const username = (opts.piUsername ?? opts.displayName).trim()
  const idx = entries.findIndex(
    (e) => e.pi_username === username || e.name === username || e.name === opts.displayName
  )

  const prev = idx >= 0 ? entries[idx] : undefined
  const prevHundredths =
    prev?.best_time != null ? normalizeBestTimeToHundredths(prev.best_time) : undefined
  const optsHundredths =
    opts.best_time !== undefined ? normalizeBestTimeToHundredths(opts.best_time) : undefined
  const mergedBestTime =
    optsHundredths !== undefined
      ? prevHundredths != null
        ? Math.min(prevHundredths, optsHundredths)
        : optsHundredths
      : prevHundredths

  const row: LeaderboardRow = withCompletionDisplay({
    id: prev?.id,
    name: opts.displayName || username,
    pi_username: username,
    score: opts.score,
    date: new Date().toLocaleDateString(),
    best_time: mergedBestTime,
    created_at: opts.created_at ?? prev?.created_at,
    selected_hero: prev?.selected_hero,
  })

  let next: LeaderboardRow[]
  if (idx >= 0) {
    next = entries.map((e, i) =>
      i === idx
        ? withCompletionDisplay({
            ...e,
            ...row,
            score: Math.max(e.score, opts.score),
            best_time: mergedBestTime,
            created_at:
              opts.score > e.score || (opts.score === e.score && opts.created_at)
                ? opts.created_at ?? e.created_at
                : e.created_at,
          })
        : e
    )
  } else {
    next = [...entries, row]
  }

  return sortLeaderboardEntries(next.map(withCompletionDisplay)).slice(0, 10)
}
