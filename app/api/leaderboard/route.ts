import { NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"
import {
  checkLeaderboardTable,
  getMissingSupabaseEnvVars,
  logLeaderboardTableError,
  logSupabaseEnvError,
} from "@/lib/supabase/diagnostics"
import { ensureLeaderboardTable } from "@/lib/supabase/ensure-leaderboard"
import {
  LEADERBOARD_SELECT_COLUMNS,
  resolveLeaderboardPiUsername,
} from "@/lib/supabase/leaderboard-identity"
import { createWriteClient } from "@/lib/supabase/write-client"
import {
  bestTimeHundredthsForSave,
  normalizeBestTimeToHundredths,
  sortLeaderboardEntries,
} from "@/lib/completion-time"

export const dynamic = "force-dynamic"
export const revalidate = 0

function noStoreHeaders() {
  return {
    "Cache-Control": "no-store, no-cache, must-revalidate",
    Pragma: "no-cache",
  }
}

function supabaseConfigErrorResponse() {
  const missing = getMissingSupabaseEnvVars()
  logSupabaseEnvError()
  return NextResponse.json(
    { error: "Supabase is not configured", debug: `Missing: ${missing.join(", ")}` },
    { status: 503 }
  )
}

async function prepareLeaderboard(supabase: ReturnType<typeof createServerClient>) {
  const ready = await ensureLeaderboardTable(supabase)
  if (!ready.ok) {
    logLeaderboardTableError(ready.message)
    return ready
  }
  return { ok: true as const }
}

async function fetchTopLeaderboard(supabase: ReturnType<typeof createServerClient>, limit: number) {
  const { data, error } = await supabase.from("leaderboard").select(LEADERBOARD_SELECT_COLUMNS).limit(50)
  if (error) return { data: null, error }
  return { data: sortLeaderboardEntries(data || []).slice(0, limit), error: null }
}

async function findLeaderboardRow(
  supabase: ReturnType<typeof createWriteClient>,
  piUsername: string
) {
  const { data: byPi, error: piError } = await supabase
    .from("leaderboard")
    .select("id, score, pi_username, player_name, best_time, created_at")
    .eq("pi_username", piUsername)
    .maybeSingle()

  if (piError) {
    console.error("[Leaderboard] Lookup by pi_username failed:", piError.message, piError.code)
    return { data: null, error: piError }
  }
  if (byPi) return { data: byPi, error: null }

  const { data: byPlayer, error: playerError } = await supabase
    .from("leaderboard")
    .select("id, score, pi_username, player_name, best_time, created_at")
    .eq("player_name", piUsername)
    .maybeSingle()

  if (playerError) {
    console.error("[Leaderboard] Lookup by player_name failed:", playerError.message, playerError.code)
    return { data: null, error: playerError }
  }
  if (byPlayer) return { data: byPlayer, error: null }

  // Legacy rows may only have username set
  const { data: byUsername, error: usernameError } = await supabase
    .from("leaderboard")
    .select("id, score, pi_username, player_name, best_time, created_at")
    .eq("username", piUsername)
    .maybeSingle()

  if (usernameError) {
    console.error("[Leaderboard] Lookup by username failed:", usernameError.message, usernameError.code)
    return { data: null, error: usernameError }
  }

  return { data: byUsername ?? null, error: null }
}

// POST: Save player's best score (updates only if new score is higher)
export async function POST(request: Request) {
  if (getMissingSupabaseEnvVars().length > 0) {
    return supabaseConfigErrorResponse()
  }

  try {
    const body = await request.json()
    const { playerName, score, gameTime, selectedHero: _selectedHero } = body
    const piUsername = resolveLeaderboardPiUsername(body)
    const completionTimeRaw = body.completionTimeCentis ?? body.completionTime

    if (score === undefined || score === null) {
      console.error("[Leaderboard] POST rejected: missing score", { piUsername })
      return NextResponse.json({ error: "Missing score" }, { status: 400 })
    }

    if (!piUsername) {
      console.error("[Leaderboard] POST rejected: missing username")
      return NextResponse.json({ error: "Missing username" }, { status: 400 })
    }

    const readClient = createServerClient()
    const prepared = await prepareLeaderboard(readClient)
    if (!prepared.ok) {
      return NextResponse.json(
        { error: "Leaderboard table unavailable", debug: prepared.message },
        { status: 503 }
      )
    }

    const supabase = createWriteClient()
    let action: "insert" | "update" | "unchanged" = "unchanged"
    let previousScore: number | null = null
    const now = new Date().toISOString()
    const numericScore = Math.max(0, Math.floor(Number(score)))
    const numericCompletionTime =
      completionTimeRaw !== undefined && completionTimeRaw !== null
        ? Math.max(0, Math.floor(Number(completionTimeRaw)))
        : null
    const numericGameTimeSeconds =
      gameTime !== undefined && gameTime !== null
        ? Math.max(0, Math.floor(Number(gameTime)))
        : null
    const numericGameTime = bestTimeHundredthsForSave(numericCompletionTime, numericGameTimeSeconds)

    const { data: existing, error: lookupError } = await findLeaderboardRow(supabase, piUsername)

    if (lookupError) {
      return NextResponse.json(
        { error: "Failed to read player record", debug: lookupError.message },
        { status: 500 }
      )
    }

    const rowPayload = {
      player_name: piUsername,
      pi_username: piUsername,
      username: piUsername,
      score: numericScore,
      created_at: now,
      ...(numericGameTime !== null ? { best_time: numericGameTime } : {}),
    }

    if (existing) {
      previousScore = existing.score
      const existingBestTime = existing.best_time as number | null | undefined
      const normalizedExisting =
        existingBestTime != null ? normalizeBestTimeToHundredths(existingBestTime) : null
      const isFasterCompletion =
        numericGameTime !== null &&
        (normalizedExisting == null || numericGameTime < normalizedExisting)

      if (numericScore > existing.score) {
        action = "update"
        const { error: updateError } = await supabase
          .from("leaderboard")
          .update(rowPayload)
          .eq("id", existing.id)

        if (updateError) {
          console.error("[Leaderboard] Score update failed:", updateError.message, updateError.code)
          return NextResponse.json(
            { error: "Failed to update score", debug: updateError.message },
            { status: 500 }
          )
        }
        console.log(`[Leaderboard] Score updated: ${existing.score} → ${numericScore} (${piUsername})`)
      } else if (numericScore === existing.score && isFasterCompletion) {
        action = "update"
        const { error: timeError } = await supabase
          .from("leaderboard")
          .update({ best_time: numericGameTime, created_at: now })
          .eq("id", existing.id)
        if (timeError) {
          console.error("[Leaderboard] best_time update failed:", timeError.message)
          return NextResponse.json(
            { error: "Failed to update completion time", debug: timeError.message },
            { status: 500 }
          )
        }
        console.log(
          `[Leaderboard] Faster completion at ${numericScore}: ${existingBestTime ?? "?"} → ${numericGameTime} (${piUsername})`
        )
      } else {
        console.log(`[Leaderboard] Score unchanged: ${numericScore} (best ${existing.score}, ${piUsername})`)
      }
    } else {
      action = "insert"
      const { error: insertError } = await supabase.from("leaderboard").insert(rowPayload)

      if (insertError) {
        console.error("[Leaderboard] Score save failed:", insertError.message, insertError.code, insertError.details)
        return NextResponse.json(
          { error: "Failed to save score", debug: insertError.message },
          { status: 500 }
        )
      }
      console.log(`[Leaderboard] Score saved: ${numericScore} (${piUsername})`)
    }

    const { data: freshLeaderboard, error: fetchError } = await fetchTopLeaderboard(readClient, 10)

    if (fetchError) {
      console.error("[Leaderboard] Supabase fetch failure after save:", fetchError.message, fetchError.code)
      return NextResponse.json(
        { error: "Score saved but leaderboard refresh failed", debug: fetchError.message },
        { status: 500 }
      )
    }

    console.log(`[Leaderboard] Supabase fetch success: ${(freshLeaderboard || []).length} entries`)

    return NextResponse.json(
      {
        success: true,
        action,
        previousScore,
        savedScore: numericScore,
        scoreUpdated: action === "update" || action === "insert",
        isNewHighScore:
          action === "insert" || (action === "update" && numericScore > (previousScore ?? 0)),
        leaderboard: freshLeaderboard || [],
      },
      { headers: noStoreHeaders() }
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

// GET: Live top scores from Supabase
export async function GET(request: Request) {
  if (getMissingSupabaseEnvVars().length > 0) {
    return supabaseConfigErrorResponse()
  }

  try {
    const { searchParams } = new URL(request.url)
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get("limit") || "10", 10)))

    const supabase = createServerClient()
    const prepared = await prepareLeaderboard(supabase)
    if (!prepared.ok) {
      return NextResponse.json(
        { error: "Leaderboard table unavailable", debug: prepared.message, leaderboard: [] },
        { status: 503, headers: noStoreHeaders() }
      )
    }

    const { data, error } = await fetchTopLeaderboard(supabase, limit)

    if (error) {
      console.error("[Leaderboard] Supabase fetch failure:", error.message, error.code)
      return NextResponse.json(
        { error: "Failed to fetch leaderboard", debug: error.message, leaderboard: [] },
        { status: 500, headers: noStoreHeaders() }
      )
    }

    console.log(`[Leaderboard] Supabase fetch success (GET): ${(data || []).length} entries`)

    return NextResponse.json({ leaderboard: data || [] }, { headers: noStoreHeaders() })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    if (message.includes("Missing Supabase environment")) {
      return supabaseConfigErrorResponse()
    }
    console.error("[Leaderboard] Unexpected GET error:", err)
    return NextResponse.json(
      { error: "Internal server error", debug: message, leaderboard: [] },
      { status: 500 }
    )
  }
}
