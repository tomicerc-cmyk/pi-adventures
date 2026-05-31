/** Normalize Pi username from API / client payloads. */
export function resolveLeaderboardPiUsername(body: {
  pi_username?: unknown
  piUsername?: unknown
  playerName?: unknown
}): string {
  return String(body.pi_username ?? body.piUsername ?? body.playerName ?? "Anonymous").trim()
}

export const LEADERBOARD_SELECT_COLUMNS =
  "id, player_name, pi_username, username, score, created_at, best_time"
