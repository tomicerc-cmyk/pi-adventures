/**
 * Leaderboard best_time is stored in hundredths (1/100 second).
 * Legacy rows may have whole seconds (e.g. 793); values below the threshold are upgraded.
 */
export const LEGACY_BEST_TIME_SECONDS_THRESHOLD = 10000

/** Normalize DB/client best_time to hundredths for sort and display. */
export function normalizeBestTimeToHundredths(raw: number): number {
  const n = Math.max(0, Math.floor(Number(raw)))
  if (n === 0) return 0
  if (n < LEGACY_BEST_TIME_SECONDS_THRESHOLD) return n * 100
  return n
}

/** Format elapsed time for leaderboard UI (e.g. 5:21, 16:10, 3:56.45). */
export function formatTimeHundredths(hundredths: number): string {
  const clamped = Math.max(0, Math.floor(hundredths))
  const minutes = Math.floor(clamped / 6000)
  const remainder = clamped % 6000
  const seconds = Math.floor(remainder / 100)
  const hh = remainder % 100
  const base = `${minutes}:${String(seconds).padStart(2, "0")}`
  if (hh === 0) return base
  return `${base}.${String(hh).padStart(2, "0")}`
}

/** Normalize stored or legacy completion_time strings for display. */
export function normalizeLeaderboardDisplayTime(raw: string): string {
  const trimmed = raw.trim()
  const match = trimmed.match(/^(\d+):(\d{2})(?:\.(\d{1,2}))?$/)
  if (!match) return trimmed.replace(/\.00$/, "")

  const minutes = Number(match[1])
  const seconds = match[2]
  const hh = match[3] ? Number(match[3].padEnd(2, "0")) : 0
  const base = `${minutes}:${seconds}`
  if (hh === 0) return base
  return `${base}.${String(hh).padStart(2, "0")}`
}

/** @deprecated Use formatTimeHundredths — same unit (1/100 second). */
export const formatCompletionTime = formatTimeHundredths

/** Leaderboard row time for UI from normalized hundredths. */
export function formatLeaderboardDisplayTime(entry: {
  completion_time?: string
  best_time?: number | null
}): string | undefined {
  if (entry.best_time !== undefined && entry.best_time !== null) {
    return formatTimeHundredths(normalizeBestTimeToHundredths(entry.best_time))
  }
  if (entry.completion_time) return normalizeLeaderboardDisplayTime(entry.completion_time)
  return undefined
}

export type LeaderboardSortRow = {
  score: number
  best_time?: number | null
  created_at?: string | null
}

/** Score desc, then fastest completion (normalized hundredths asc), then earliest created_at. */
export function sortLeaderboardEntries<T extends LeaderboardSortRow>(rows: T[]): T[] {
  return [...rows].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score
    const aTime =
      a.best_time !== undefined && a.best_time !== null
        ? normalizeBestTimeToHundredths(a.best_time)
        : Number.POSITIVE_INFINITY
    const bTime =
      b.best_time !== undefined && b.best_time !== null
        ? normalizeBestTimeToHundredths(b.best_time)
        : Number.POSITIVE_INFINITY
    if (aTime !== bTime) return aTime - bTime
    const aCreated = a.created_at ? new Date(a.created_at).getTime() : Number.POSITIVE_INFINITY
    const bCreated = b.created_at ? new Date(b.created_at).getTime() : Number.POSITIVE_INFINITY
    return aCreated - bCreated
  })
}

/** Persist leaderboard best_time always as hundredths. */
export function bestTimeHundredthsForSave(
  completionTimeCentis: number | null,
  gameTimeSeconds: number | null
): number | null {
  if (completionTimeCentis !== null) {
    return Math.max(0, Math.floor(completionTimeCentis))
  }
  if (gameTimeSeconds !== null) {
    return Math.max(0, Math.floor(gameTimeSeconds)) * 100
  }
  return null
}
