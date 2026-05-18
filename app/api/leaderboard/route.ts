import { NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"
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
    const now = new Date().toISOString()

    const { data: existing, error: lookupError } = await supabase
      .from("leaderboard")
      .select("id, score, best_time")
      .eq("pi_username", lookupKey)
      .maybeSingle()

    if (lookupError) {
      console.error("[Leaderboard] Player lookup failed:", lookupError.message, lookupError.code)
      return NextResponse.json(
        { error: "Failed to read player record", debug: lookupError.message },
        { status: 500 }
      )
    }

    const heroPayload = selectedHero ? { selected_hero: selectedHero } : {}

    if (existing) {
      const isBetterScore = score > existing.score
      const isSameScoreFasterTime =
        score === existing.score && gameTime != null && (!existing.best_time || gameTime < existing.best_time)

      if (isBetterScore) {
        isNewHighScore = true
        const updatePayload = {
          score,
          best_time: gameTime ?? null,
          player_name: displayName,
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
      } else if (isSameScoreFasterTime) {
        isNewBestTime = true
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
      }
    } else {
      isNewHighScore = true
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

    return NextResponse.json(
      {
        success: true,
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
      console.error("[Leaderboard] Fetch error:", error.message, error.code)
      return NextResponse.json(
        { error: "Failed to fetch leaderboard", debug: error.message },
        { status: 500 }
      )
    }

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
