import { NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"
import {
  checkLeaderboardTable,
  getMissingSupabaseEnvVars,
  logLeaderboardTableError,
  logSupabaseEnvError,
} from "@/lib/supabase/diagnostics"
import { ensureLeaderboardTable } from "@/lib/supabase/ensure-leaderboard"

export const dynamic = "force-dynamic"
export const revalidate = 0

const LEADERBOARD_COLUMNS = "id, username, score, created_at"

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
  return supabase
    .from("leaderboard")
    .select(LEADERBOARD_COLUMNS)
    .order("score", { ascending: false })
    .limit(limit)
}

// POST: Save player's best score (updates only if new score is higher)
export async function POST(request: Request) {
  if (getMissingSupabaseEnvVars().length > 0) {
    return supabaseConfigErrorResponse()
  }

  try {
    const body = await request.json()
    const { playerName, piUsername, score, gameTime: _gameTime, selectedHero: _selectedHero } = body

    if (score === undefined || score === null) {
      return NextResponse.json({ error: "Missing score" }, { status: 400 })
    }

    const username = String(piUsername || playerName || "Anonymous").trim()
    if (!username) {
      return NextResponse.json({ error: "Missing username" }, { status: 400 })
    }

    const supabase = createServerClient()
    const prepared = await prepareLeaderboard(supabase)
    if (!prepared.ok) {
      return NextResponse.json(
        { error: "Leaderboard table unavailable", debug: prepared.message },
        { status: 503 }
      )
    }

    let action: "insert" | "update" | "unchanged" = "unchanged"
    let previousScore: number | null = null
    const now = new Date().toISOString()
    const numericScore = Math.max(0, Math.floor(Number(score)))

    const { data: existing, error: lookupError } = await supabase
      .from("leaderboard")
      .select("id, score")
      .eq("username", username)
      .maybeSingle()

    if (lookupError) {
      console.error("[Leaderboard] Player lookup failed:", lookupError.message)
      return NextResponse.json(
        { error: "Failed to read player record", debug: lookupError.message },
        { status: 500 }
      )
    }

    if (existing) {
      previousScore = existing.score
      if (numericScore > existing.score) {
        action = "update"
        const { error: updateError } = await supabase
          .from("leaderboard")
          .update({ score: numericScore, created_at: now })
          .eq("id", existing.id)

        if (updateError) {
          console.error("[Leaderboard] Score update failed:", updateError.message)
          return NextResponse.json(
            { error: "Failed to update score", debug: updateError.message },
            { status: 500 }
          )
        }
        console.log(`[Leaderboard] Score updated: ${existing.score} → ${numericScore} (${username})`)
      } else {
        console.log(`[Leaderboard] Score unchanged: ${numericScore} (best ${existing.score}, ${username})`)
      }
    } else {
      action = "insert"
      const { error: insertError } = await supabase.from("leaderboard").insert({
        username,
        score: numericScore,
        created_at: now,
      })

      if (insertError) {
        console.error("[Leaderboard] Score save failed:", insertError.message)
        return NextResponse.json(
          { error: "Failed to save score", debug: insertError.message },
          { status: 500 }
        )
      }
      console.log(`[Leaderboard] Score saved: ${numericScore} (${username})`)
    }

    const { data: freshLeaderboard, error: fetchError } = await fetchTopLeaderboard(supabase, 10)

    if (fetchError) {
      console.error("[Leaderboard] Supabase fetch failure after save:", fetchError.message)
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
      console.error("[Leaderboard] Supabase fetch failure:", error.message)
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
