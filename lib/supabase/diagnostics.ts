import type { SupabaseClient } from "@supabase/supabase-js"

const REQUIRED_ENV = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY"] as const

export function getMissingSupabaseEnvVars(): string[] {
  return REQUIRED_ENV.filter((key) => !process.env[key]?.trim())
}

export function logSupabaseEnvError(): void {
  const missing = getMissingSupabaseEnvVars()
  if (missing.length === 0) return

  console.error(
    "[Leaderboard] Supabase is not configured. Missing environment variable(s):\n" +
      missing.map((v) => `  - ${v}`).join("\n") +
      "\nAdd them to .env.local and restart the dev server."
  )
}

export async function checkLeaderboardTable(
  supabase: SupabaseClient
): Promise<{ ok: true } | { ok: false; message: string }> {
  const { error } = await supabase.from("leaderboard").select("id").limit(1)

  if (!error) return { ok: true }

  const msg = error.message?.toLowerCase() ?? ""
  if (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    msg.includes("does not exist") ||
    msg.includes("could not find the table") ||
    msg.includes("schema cache")
  ) {
    return {
      ok: false,
      message:
        'Supabase table "leaderboard" was not found.\n' +
        "Expected columns: id, player_name, pi_username, username, score, created_at, best_time (optional).",
    }
  }

  if (error.code === "PGRST301" || msg.includes("permission denied") || msg.includes("row-level security")) {
    return {
      ok: false,
      message:
        'Cannot read table "leaderboard" (RLS or permissions). Run supabase/migrations/001_leaderboard.sql to enable public read/write policies.',
    }
  }

  return {
    ok: false,
    message: `Supabase leaderboard table check failed: ${error.message} (code: ${error.code ?? "unknown"})`,
  }
}

export function logLeaderboardTableError(message: string): void {
  console.error(`[Leaderboard] ${message}`)
}
