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
    msg.includes("does not exist") ||
    msg.includes("could not find the table")
  ) {
    return {
      ok: false,
      message:
        'Supabase table "leaderboard" was not found. Create it in the Supabase SQL editor, for example:\n' +
        "  CREATE TABLE leaderboard (\n" +
        "    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),\n" +
        "    player_name text NOT NULL,\n" +
        "    pi_username text UNIQUE,\n" +
        "    score integer NOT NULL DEFAULT 0,\n" +
        "    best_time integer,\n" +
        "    selected_hero text,\n" +
        "    created_at timestamptz DEFAULT now()\n" +
        "  );",
    }
  }

  if (error.code === "PGRST301" || msg.includes("permission denied") || msg.includes("row-level security")) {
    return {
      ok: false,
      message:
        'Cannot read table "leaderboard" (RLS or permissions). Allow SELECT/INSERT/UPDATE for the anon key or add appropriate RLS policies.',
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
