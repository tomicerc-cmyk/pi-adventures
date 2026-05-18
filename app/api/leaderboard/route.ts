import { NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"
export const revalidate = 0
import {
  checkLeaderboardTable,
  getMissingSupabaseEnvVars,
  logLeaderboardTableError,
  logSupabaseEnvError,
} from "@/lib/supabase/diagnostics"

const LEADERBOARD_COLUMNS =
  "id, player_name, pi_username, score, best_time, selected_hero, created_at"

function isMissingHeroColumn(message: string | undefined): boolean {
  return Boolean(message?.toLowerCase().includes("selected_hero"))
}

function logMissingHeroColumn(): void {
  console.error(
    '[Leaderboard] Column "selected_hero" is missing. Run in Supabase SQL:\n' +
      "  ALTER TABLE leaderboard ADD COLUMN IF NOT EXISTS selected_hero text;"
  )
}

function supabaseConfigErrorResponse() {
  const missing = getMissingSupabaseEnvVars()
  logSupabaseEnvError()
  return NextResponse.json(
    {
      error: "Supabase is not configured",
      debug: `Missing: ${missing.join(", ")}`,
    },
    { status: 503 }
  )
}

async function fetchTopLeaderboard(supabase: ReturnType<typeof createServerClient>, limit: number) {
  const query = supabase
    .from("leaderboard")
    .select(LEADERBOARD_COLUMNS)
    .order("score", { ascending: false })
    .order("best_time", { ascending: true, nullsFirst: false })
    .limit(limit)

  const result = await query
  if (result.error && isMissingHeroColumn(result.error.message)) {
    logMissingHeroColumn()
    return supabase
      .from("leaderboard")
      .select("id, player_name, pi_username, score, best_time, created_at")
      .order("score", { ascending: false })
      .order("best_time", { ascending: true, nullsFirst: false })
      .limit(limit)
  }
  return result
}

type ExistingRow = { id: string; score: number; best_time: number | null; pi_username?: string | null }

async function findExistingLeaderboardRow(
  supabase: ReturnType<typeof createServerClient>,
  lookupKey: string,
  piUsername: string | undefined,
  playerName: string
): Promise<ExistingRow | null> {
  const { data: byUsername, error: e1 } = await supabase
    .from("leaderboard")
    .select("id, score, best_time, pi_username")
    .eq("pi_username", lookupKey)
    .maybeSingle()

  if (e1 && e1.code !== "PGRST116") {
    console.error("[Leaderboard] Lookup by pi_username failed:", e1.message)
    return null
  }
  if (byUsername) return byUsername as ExistingRow

  if (piUsername) {
    const { data: byPiName, error: e2 } = await supabase
      .from("leaderboard")
      .select("id, score, best_time, pi_username")
      .eq("player_name", piUsername)
      .maybeSingle()
    if (!e2 && byPiName) return byPiName as ExistingRow
  }

  const { data: byPlayerName, error: e3 } = await supabase
    .from("leaderboard")
    .select("id, score, best_time, pi_username")
    .eq("player_name", playerName)
    .maybeSingle()

  if (e3 && e3.code !== "PGRST116") {
    console.error("[Leaderboard] Lookup by player_name failed:", e3.message)
  }
  return (byPlayerName as ExistingRow | null) ?? null
}

// POST: Submit a game result — keeps best score per player
export async function POST(request: Request) {
  if (getMissingSupabaseEnvVars().length > 0) {
    return supabaseConfigErrorResponse()
  }

  try {
    const { playerName, piUsername, score, gameTime, selectedHero } = await request.json()

    if (!playerName || score === undefined) {
      return NextResponse.json({ error: "Missing playerName or score" }, { status: 400 })
    }

    const supabase = createServerClient()
    const tableCheck = await checkLeaderboardTable(supabase)
    if (!tableCheck.ok) {
      logLeaderboardTableError(tableCheck.message)
      return NextResponse.json({ error: "Leaderboard table unavailable", debug: tableCheck.message }, { status: 503 })
    }

    const lookupKey = (piUsername || playerName).trim()
    const displayName = (piUsername || playerName).trim()
    let isNewHighScore = false
    let isNewBestTime = false
    let action: "insert" | "update" | "unchanged" = "unchanged"
    let previousScore: number | null = null
    const now = new Date().toISOString()

    const existing = await findExistingLeaderboardRow(supabase, lookupKey, piUsername, playerName)
    previousScore = existing?.score ?? null

    const heroPayload = selectedHero ? { selected_hero: selectedHero } : {}

    if (existing) {
      const isBetterScore = score > existing.score
      const isSameScoreFasterTime =
        score === existing.score && gameTime != null && (!existing.best_time || gameTime < existing.best_time)

      if (isBetterScore) {
        isNewHighScore = true
        action = "update"
        const updatePayload = {
          score,
          best_time: gameTime ?? null,
          player_name: displayName,
          pi_username: lookupKey,
          created_at: now,
          ...heroPayload,
        }
        let { error: updateError } = await supabase.from("leaderboard").update(updatePayload).eq("id", existing.id)

        if (updateError && isMissingHeroColumn(updateError.message) && selectedHero) {
          logMissingHeroColumn()
          ;({ error: updateError } = await supabase
            .from("leaderboard")
            .update({
              score,
              best_time: gameTime ?? null,
              player_name: displayName,
              created_at: now,
            })
            .eq("id", existing.id))
        }

        if (updateError) {
          console.error("[Leaderboard] Score update failed:", updateError.message, updateError.code)
          return NextResponse.json(
            { error: "Failed to save score", debug: updateError.message },
            { status: 500 }
          )
        }
        console.log(
          `[Leaderboard] Score updated: ${existing.score} → ${score} (pi_username=${lookupKey})`
        )
      } else if (isSameScoreFasterTime) {
        isNewBestTime = true
        action = "update"
        let { error: updateError } = await supabase
          .from("leaderboard")
          .update({
            best_time: gameTime,
            created_at: now,
            ...heroPayload,
          })
          .eq("id", existing.id)

        if (updateError && isMissingHeroColumn(updateError.message) && selectedHero) {
          logMissingHeroColumn()
          ;({ error: updateError } = await supabase
            .from("leaderboard")
            .update({ best_time: gameTime, created_at: now })
            .eq("id", existing.id))
        }

        if (updateError) {
          console.error("[Leaderboard] Best time update failed:", updateError.message)
          return NextResponse.json(
            { error: "Failed to save best time", debug: updateError.message },
            { status: 500 }
          )
        }
        console.log(`[Leaderboard] Best time updated for score ${score} (pi_username=${lookupKey})`)
      } else {
        console.log(
          `[Leaderboard] Score unchanged: ${score} (best ${existing.score}, pi_username=${lookupKey})`
        )
      }
    } else {
      isNewHighScore = true
      action = "insert"
      const insertPayload = {
        player_name: displayName,
        pi_username: lookupKey,
        score,
        best_time: gameTime ?? null,
        created_at: now,
        ...heroPayload,
      }
      let { error: insertError } = await supabase.from("leaderboard").insert(insertPayload)

      if (insertError && isMissingHeroColumn(insertError.message) && selectedHero) {
        logMissingHeroColumn()
        ;({ error: insertError } = await supabase.from("leaderboard").insert({
          player_name: displayName,
          pi_username: lookupKey,
          score,
          best_time: gameTime ?? null,
          created_at: now,
        }))
      }

      if (insertError) {
        console.error("[Leaderboard] Insert failed:", insertError.message, insertError.code)
        return NextResponse.json(
          { error: "Failed to save new score", debug: insertError.message },
          { status: 500 }
        )
      }
      console.log(`[Leaderboard] Score saved (new player): ${score} (pi_username=${lookupKey})`)
    }

    // game_stats (non-blocking for leaderboard response)
    if (piUsername) {
      try {
        const { data: stats } = await supabase
          .from("game_stats")
          .select("*")
          .eq("pi_username", piUsername)
          .maybeSingle()

        if (stats) {
          const qualifiesForStreak = score >= 30
          const newStreak = qualifiesForStreak ? stats.current_streak + 1 : 0
          const newBestScore = Math.max(stats.best_score, score)
          let newBestTime = stats.best_time
          if (score > stats.best_score && gameTime) {
            newBestTime = gameTime
          } else if (
            score === stats.best_score &&
            gameTime &&
            (!stats.best_time || gameTime < stats.best_time)
          ) {
            newBestTime = gameTime
          }

          await supabase
            .from("game_stats")
            .update({
              total_games: stats.total_games + 1,
              total_coins: stats.total_coins + score,
              best_score: newBestScore,
              best_time: newBestTime,
              current_streak: newStreak,
              best_streak: Math.max(stats.best_streak, newStreak),
              last_played_at: now,
            })
            .eq("pi_username", piUsername)
        } else {
          await supabase.from("game_stats").insert({
            pi_username: piUsername,
            total_games: 1,
            total_coins: score,
            best_score: score,
            best_time: gameTime ?? null,
            current_streak: score >= 30 ? 1 : 0,
            best_streak: score >= 30 ? 1 : 0,
            last_played_at: now,
          })
        }
      } catch (statsErr) {
        console.warn("[Leaderboard] game_stats update skipped:", statsErr)
      }
    }

    const { data: freshLeaderboard, error: fetchError } = await fetchTopLeaderboard(supabase, 10)

    if (fetchError) {
      console.error("[Leaderboard] Refresh after save failed:", fetchError.message)
      return NextResponse.json(
        { error: "Score saved but leaderboard refresh failed", debug: fetchError.message },
        { status: 500 }
      )
    }

    console.log(
      `[Leaderboard] Supabase fetch success after save: ${(freshLeaderboard || []).length} entries`
    )

    return NextResponse.json(
      {
        success: true,
        action,
        previousScore,
        savedScore: score,
        scoreUpdated: action === "update" || action === "insert",
        isNewHighScore,
        isNewBestTime,
        leaderboard: freshLeaderboard || [],
      },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
          Pragma: "no-cache",
        },
      }
    )
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    if (message.includes("Missing Supabase environment")) {
      return supabaseConfigErrorResponse()
    }
    console.error("[Leaderboard] Unexpected POST error:", err)
    return NextResponse.json({ error: "Internal server error", debug: message }, { status: 500 })
  }
}

// GET: Top leaderboard entries
export async function GET(request: Request) {
  if (getMissingSupabaseEnvVars().length > 0) {
    return supabaseConfigErrorResponse()
  }

  try {
    const { searchParams } = new URL(request.url)
    const limit = parseInt(searchParams.get("limit") || "10", 10)

    const supabase = createServerClient()
    const tableCheck = await checkLeaderboardTable(supabase)
    if (!tableCheck.ok) {
      logLeaderboardTableError(tableCheck.message)
      return NextResponse.json({ error: "Leaderboard table unavailable", debug: tableCheck.message }, { status: 503 })
    }

    const { data, error } = await fetchTopLeaderboard(supabase, limit)

    if (error) {
      console.error("[Leaderboard] Supabase fetch failure:", error.message, error.code)
      return NextResponse.json(
        { error: "Failed to fetch leaderboard", debug: error.message },
        { status: 500 }
      )
    }

    console.log(`[Leaderboard] Supabase fetch success (GET): ${(data || []).length} entries`)

    return NextResponse.json(
      { leaderboard: data || [] },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
          Pragma: "no-cache",
        },
      }
    )
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    if (message.includes("Missing Supabase environment")) {
      return supabaseConfigErrorResponse()
    }
    console.error("[Leaderboard] Unexpected GET error:", err)
    return NextResponse.json({ error: "Internal server error", debug: message }, { status: 500 })
  }
}
