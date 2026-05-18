import { NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"

// GET: Fetch game stats for a specific player
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const piUsername = searchParams.get("piUsername")

    if (!piUsername) {
      return NextResponse.json({ error: "Missing piUsername parameter" }, { status: 400 })
    }

    const supabase = createServerClient()

    const { data, error } = await supabase
      .from("game_stats")
      .select("*")
      .eq("pi_username", piUsername)
      .single()

    if (error && error.code !== "PGRST116") {
      // PGRST116 = no rows returned (new player)
      console.error("[GameStats] Fetch error:", error)
      return NextResponse.json({ error: "Failed to fetch stats" }, { status: 500 })
    }

    // Return stats or defaults for new player
    const stats = data || {
      pi_username: piUsername,
      total_games: 0,
      total_coins: 0,
      best_score: 0,
      best_time: null,
      current_streak: 0,
      best_streak: 0,
    }

    return NextResponse.json({ stats })
  } catch (err) {
    console.error("[GameStats] Unexpected error:", err)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
