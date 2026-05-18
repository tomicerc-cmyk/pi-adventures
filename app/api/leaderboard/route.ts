import { NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"

// POST: Submit a game result - saves best score only per player, with time as tiebreaker
export async function POST(request: Request) {
  try {
    const { playerName, piUsername, score, gameTime } = await request.json()

    if (!playerName || score === undefined) {
      return NextResponse.json({ error: "Missing playerName or score" }, { status: 400 })
    }

    const supabase = createServerClient()
    const lookupKey = piUsername || playerName
    let isNewHighScore = false
    let isNewBestTime = false

    // Check if player already has a leaderboard entry
    const { data: existing } = await supabase
      .from("leaderboard")
      .select("id, score, best_time")
      .eq("pi_username", lookupKey)
      .single()

    if (existing) {
      // New high score OR same score with faster time
      const isBetterScore = score > existing.score
      const isSameScoreFasterTime = score === existing.score && gameTime && (!existing.best_time || gameTime < existing.best_time)
      
      if (isBetterScore) {
        isNewHighScore = true
        await supabase
          .from("leaderboard")
          .update({
            score,
            best_time: gameTime || null,
            player_name: playerName,
            created_at: new Date().toISOString(),
          })
          .eq("id", existing.id)
      } else if (isSameScoreFasterTime) {
        isNewBestTime = true
        await supabase
          .from("leaderboard")
          .update({
            best_time: gameTime,
            created_at: new Date().toISOString(),
          })
          .eq("id", existing.id)
      }
    } else {
      // New player entry
      isNewHighScore = true
      await supabase.from("leaderboard").insert({
        player_name: playerName,
        pi_username: lookupKey,
        score,
        best_time: gameTime || null,
      })
    }

    // Update game_stats (total games, total coins, streaks, best time)
    if (piUsername) {
      const { data: stats } = await supabase
        .from("game_stats")
        .select("*")
        .eq("pi_username", piUsername)
        .single()

      if (stats) {
        const qualifiesForStreak = score >= 30
        const newStreak = qualifiesForStreak ? stats.current_streak + 1 : 0
        const newBestScore = Math.max(stats.best_score, score)
        // Update best_time only if it's a new high score or if current time is better
        let newBestTime = stats.best_time
        if (score > stats.best_score && gameTime) {
          newBestTime = gameTime
        } else if (score === stats.best_score && gameTime && (!stats.best_time || gameTime < stats.best_time)) {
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
            last_played_at: new Date().toISOString(),
          })
          .eq("pi_username", piUsername)
      } else {
        await supabase.from("game_stats").insert({
          pi_username: piUsername,
          total_games: 1,
          total_coins: score,
          best_score: score,
          best_time: gameTime || null,
          current_streak: score >= 30 ? 1 : 0,
          best_streak: score >= 30 ? 1 : 0,
          last_played_at: new Date().toISOString(),
        })
      }
    }

    // Fetch and return updated leaderboard immediately after submission
    const { data: freshLeaderboard } = await supabase
      .from("leaderboard")
      .select("id, player_name, pi_username, score, best_time, created_at")
      .order("score", { ascending: false })
      .order("best_time", { ascending: true, nullsFirst: false })
      .limit(10)

    return NextResponse.json({ 
      success: true, 
      isNewHighScore, 
      isNewBestTime,
      leaderboard: freshLeaderboard || []
    })
  } catch (err) {
    console.error("[Leaderboard] Unexpected error:", err)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

// GET: Fetch top 10 leaderboard entries (best score per player, time as tiebreaker)
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const limit = parseInt(searchParams.get("limit") || "10", 10)

    const supabase = createServerClient()

    // Order by score DESC, then by best_time ASC (faster time wins ties)
    const { data, error } = await supabase
      .from("leaderboard")
      .select("id, player_name, pi_username, score, best_time, created_at")
      .order("score", { ascending: false })
      .order("best_time", { ascending: true, nullsFirst: false })
      .limit(limit)

    if (error) {
      console.error("[Leaderboard] Fetch error:", error)
      return NextResponse.json({ error: "Failed to fetch leaderboard" }, { status: 500 })
    }

    // Return with cache-busting headers to ensure fresh data
    return NextResponse.json(
      { leaderboard: data || [] },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate',
          'Pragma': 'no-cache',
        },
      }
    )
  } catch (err) {
    console.error("[Leaderboard] Unexpected error:", err)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
