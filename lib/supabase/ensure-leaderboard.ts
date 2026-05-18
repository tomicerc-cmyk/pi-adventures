import type { SupabaseClient } from "@supabase/supabase-js"
import { checkLeaderboardTable } from "@/lib/supabase/diagnostics"

const LEADERBOARD_SETUP_SQL = `
CREATE TABLE IF NOT EXISTS public.leaderboard (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username text NOT NULL UNIQUE,
  score integer NOT NULL DEFAULT 0 CHECK (score >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS leaderboard_score_desc_idx ON public.leaderboard (score DESC);

ALTER TABLE public.leaderboard ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "leaderboard_public_select" ON public.leaderboard;
DROP POLICY IF EXISTS "leaderboard_public_insert" ON public.leaderboard;
DROP POLICY IF EXISTS "leaderboard_public_update" ON public.leaderboard;

CREATE POLICY "leaderboard_public_select" ON public.leaderboard
  FOR SELECT USING (true);

CREATE POLICY "leaderboard_public_insert" ON public.leaderboard
  FOR INSERT WITH CHECK (true);

CREATE POLICY "leaderboard_public_update" ON public.leaderboard
  FOR UPDATE USING (true) WITH CHECK (true);
`

let setupAttempted = false
let setupSucceeded = false

async function runSqlWithPostgres(): Promise<boolean> {
  const dbUrl = process.env.SUPABASE_DB_URL || process.env.DATABASE_URL
  if (!dbUrl?.trim()) {
    console.warn(
      "[Leaderboard] Table missing. Set SUPABASE_DB_URL (Postgres connection string) for auto-create, " +
        "or run supabase/migrations/001_leaderboard.sql in the Supabase SQL Editor."
    )
    return false
  }

  try {
    const postgres = (await import("postgres")).default
    const sql = postgres(dbUrl, { max: 1, ssl: "require" })
    await sql.unsafe(LEADERBOARD_SETUP_SQL)
    await sql.end({ timeout: 5 })
    console.log("[Leaderboard] Table created automatically via SUPABASE_DB_URL")
    return true
  } catch (err) {
    console.error("[Leaderboard] Auto-create failed:", err)
    return false
  }
}

/** Creates leaderboard + RLS policies when the table is missing (once per server lifetime). */
export async function ensureLeaderboardTable(
  supabase: SupabaseClient
): Promise<{ ok: true } | { ok: false; message: string }> {
  const check = await checkLeaderboardTable(supabase)
  if (check.ok) return { ok: true }

  if (setupSucceeded) {
    return await checkLeaderboardTable(supabase)
  }

  if (!setupAttempted) {
    setupAttempted = true
    const created = await runSqlWithPostgres()
    if (created) {
      setupSucceeded = true
      const recheck = await checkLeaderboardTable(supabase)
      if (recheck.ok) return { ok: true }
    }
  }

  return {
    ok: false,
    message:
      check.message +
      "\n\nRun supabase/migrations/001_leaderboard.sql in your Supabase SQL Editor, " +
      "or set SUPABASE_DB_URL for automatic setup.",
  }
}
