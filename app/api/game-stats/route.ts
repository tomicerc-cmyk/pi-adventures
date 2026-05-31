import { NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase/server"
import { getMissingSupabaseEnvVars, logSupabaseEnvError } from "@/lib/supabase/diagnostics"
import { createWriteClient } from "@/lib/supabase/write-client"

function resolvePiUsername(body: { pi_username?: unknown; piUsername?: unknown }): string {
  return String(body.pi_username ?? body.piUsername ?? "").trim()
}

// GET: Fetch game stats for a specific player
export async function GET(request: Request) {
  if (getMissingSupabaseEnvVars().length > 0) {
    logSupabaseEnvError()
    return NextResponse.json(
      { error: "Supabase is not configured", stats: null },
      { status: 503 }
    )
  }

  try {
    const { searchParams } = new URL(request.url)
    const piUsername = searchParams.get("piUsername")?.trim()

    if (!piUsername) {
      console.error("[GameStats] GET rejected: missing piUsername")
      return NextResponse.json({ error: "Missing piUsername parameter" }, { status: 400 })
    }

    const supabase = createServerClient()

    const { data, error } = await supabase
      .from("game_stats")
      .select("*")
      .eq("pi_username", piUsername)
      .maybeSingle()

    if (error) {
      console.error("[GameStats] Fetch error:", error.message, error.code, error.details)
      return NextResponse.json({ error: "Failed to fetch stats", debug: error.message }, { status: 500 })
    }

    const stats = data
      ? {
          ...data,
          pimimi_unlocked: Boolean(data.pimimi_unlocked),
          pibob_space_unlocked: Boolean(data.pibob_space_unlocked),
          pibob_elegant_unlocked: Boolean(data.pibob_elegant_unlocked),
          pilily_sport_unlocked: Boolean(data.pilily_sport_unlocked),
          pilily_golden_unlocked: Boolean(data.pilily_golden_unlocked),
        }
      : {
          pi_username: piUsername,
          total_games: 0,
          total_coins: 0,
          best_score: 0,
          best_time: null,
          current_streak: 0,
          best_streak: 0,
          pimimi_unlocked: false,
          pibob_space_unlocked: false,
          pibob_elegant_unlocked: false,
          pilily_sport_unlocked: false,
          pilily_golden_unlocked: false,
        }

    return NextResponse.json({ stats })
  } catch (err) {
    console.error("[GameStats] Unexpected GET error:", err)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

// POST: Upsert aggregated stats after each game
export async function POST(request: Request) {
  if (getMissingSupabaseEnvVars().length > 0) {
    logSupabaseEnvError()
    return NextResponse.json({ error: "Supabase is not configured" }, { status: 503 })
  }

  try {
    const body = await request.json()
    const piUsername = resolvePiUsername(body)

    if (!piUsername) {
      console.error("[GameStats] POST rejected: missing pi_username")
      return NextResponse.json({ error: "Missing pi_username" }, { status: 400 })
    }

    if (body.setPimimiUnlocked === true) {
      const supabase = createWriteClient()
      const now = new Date().toISOString()
      const { data: existing, error: lookupError } = await supabase
        .from("game_stats")
        .select("*")
        .eq("pi_username", piUsername)
        .maybeSingle()

      if (lookupError) {
        console.error("[GameStats] Pimimi unlock lookup failed:", lookupError.message, lookupError.code)
        return NextResponse.json(
          { error: "Failed to read stats", debug: lookupError.message },
          { status: 500 }
        )
      }

      if (existing) {
        if (existing.pimimi_unlocked) {
          console.log(`[GameStats] PiMimi already unlocked for ${piUsername}`)
          return NextResponse.json({
            success: true,
            action: "unchanged",
            stats: { ...existing, pimimi_unlocked: true },
          })
        }

        const { error: updateError } = await supabase
          .from("game_stats")
          .update({ pimimi_unlocked: true, last_played_at: now })
          .eq("pi_username", piUsername)

        if (updateError) {
          console.error("[GameStats] PiMimi unlock update failed:", updateError.message, updateError.code)
          return NextResponse.json(
            { error: "Failed to save PiMimi unlock", debug: updateError.message },
            { status: 500 }
          )
        }

        console.log(`[GameStats] PiMimi unlocked (update) for ${piUsername}`)
        return NextResponse.json({
          success: true,
          action: "update",
          stats: { ...existing, pimimi_unlocked: true, last_played_at: now },
        })
      }

      const insertPayload = {
        pi_username: piUsername,
        total_games: 0,
        total_coins: 0,
        best_score: 0,
        best_time: null,
        current_streak: 0,
        best_streak: 0,
        pimimi_unlocked: true,
        last_played_at: now,
      }

      const { error: insertError } = await supabase.from("game_stats").insert(insertPayload)

      if (insertError) {
        console.error("[GameStats] PiMimi unlock insert failed:", insertError.message, insertError.code)
        return NextResponse.json(
          { error: "Failed to save PiMimi unlock", debug: insertError.message },
          { status: 500 }
        )
      }

      console.log(`[GameStats] PiMimi unlocked (insert) for ${piUsername}`)
      return NextResponse.json({ success: true, action: "insert", stats: insertPayload })
    }

    if (body.setPibobSpaceUnlocked === true) {
      const supabase = createWriteClient()
      const now = new Date().toISOString()
      const { data: existing, error: lookupError } = await supabase
        .from("game_stats")
        .select("*")
        .eq("pi_username", piUsername)
        .maybeSingle()

      if (lookupError) {
        console.error("[GameStats] PiBob Space unlock lookup failed:", lookupError.message, lookupError.code)
        return NextResponse.json(
          { error: "Failed to read stats", debug: lookupError.message },
          { status: 500 }
        )
      }

      if (existing) {
        if (existing.pibob_space_unlocked) {
          console.log(`[GameStats] PiBob Space already unlocked for ${piUsername}`)
          return NextResponse.json({
            success: true,
            action: "unchanged",
            stats: { ...existing, pibob_space_unlocked: true },
          })
        }

        const { error: updateError } = await supabase
          .from("game_stats")
          .update({ pibob_space_unlocked: true, last_played_at: now })
          .eq("pi_username", piUsername)

        if (updateError) {
          console.error("[GameStats] PiBob Space unlock update failed:", updateError.message, updateError.code)
          return NextResponse.json(
            { error: "Failed to save PiBob Space unlock", debug: updateError.message },
            { status: 500 }
          )
        }

        console.log(`[GameStats] PiBob Space unlocked (update) for ${piUsername}`)
        return NextResponse.json({
          success: true,
          action: "update",
          stats: { ...existing, pibob_space_unlocked: true, last_played_at: now },
        })
      }

      const insertPayload = {
        pi_username: piUsername,
        total_games: 0,
        total_coins: 0,
        best_score: 0,
        best_time: null,
        current_streak: 0,
        best_streak: 0,
        pibob_space_unlocked: true,
        last_played_at: now,
      }

      const { error: insertError } = await supabase.from("game_stats").insert(insertPayload)

      if (insertError) {
        console.error("[GameStats] PiBob Space unlock insert failed:", insertError.message, insertError.code)
        return NextResponse.json(
          { error: "Failed to save PiBob Space unlock", debug: insertError.message },
          { status: 500 }
        )
      }

      console.log(`[GameStats] PiBob Space unlocked (insert) for ${piUsername}`)
      return NextResponse.json({ success: true, action: "insert", stats: insertPayload })
    }

    if (body.setPibobElegantUnlocked === true) {
      const supabase = createWriteClient()
      const now = new Date().toISOString()
      const { data: existing, error: lookupError } = await supabase
        .from("game_stats")
        .select("*")
        .eq("pi_username", piUsername)
        .maybeSingle()

      if (lookupError) {
        console.error("[GameStats] PiBob Elegant unlock lookup failed:", lookupError.message, lookupError.code)
        return NextResponse.json(
          { error: "Failed to read stats", debug: lookupError.message },
          { status: 500 }
        )
      }

      if (existing) {
        if (existing.pibob_elegant_unlocked) {
          console.log(`[GameStats] PiBob Elegant already unlocked for ${piUsername}`)
          return NextResponse.json({
            success: true,
            action: "unchanged",
            stats: { ...existing, pibob_elegant_unlocked: true },
          })
        }

        const { error: updateError } = await supabase
          .from("game_stats")
          .update({ pibob_elegant_unlocked: true, last_played_at: now })
          .eq("pi_username", piUsername)

        if (updateError) {
          console.error("[GameStats] PiBob Elegant unlock update failed:", updateError.message, updateError.code)
          return NextResponse.json(
            { error: "Failed to save PiBob Elegant unlock", debug: updateError.message },
            { status: 500 }
          )
        }

        console.log(`[GameStats] PiBob Elegant unlocked (update) for ${piUsername}`)
        return NextResponse.json({
          success: true,
          action: "update",
          stats: { ...existing, pibob_elegant_unlocked: true, last_played_at: now },
        })
      }

      const insertPayload = {
        pi_username: piUsername,
        total_games: 0,
        total_coins: 0,
        best_score: 0,
        best_time: null,
        current_streak: 0,
        best_streak: 0,
        pibob_elegant_unlocked: true,
        last_played_at: now,
      }

      const { error: insertError } = await supabase.from("game_stats").insert(insertPayload)

      if (insertError) {
        console.error("[GameStats] PiBob Elegant unlock insert failed:", insertError.message, insertError.code)
        return NextResponse.json(
          { error: "Failed to save PiBob Elegant unlock", debug: insertError.message },
          { status: 500 }
        )
      }

      console.log(`[GameStats] PiBob Elegant unlocked (insert) for ${piUsername}`)
      return NextResponse.json({ success: true, action: "insert", stats: insertPayload })
    }

    if (body.setPililySportUnlocked === true) {
      const supabase = createWriteClient()
      const now = new Date().toISOString()
      const { data: existing, error: lookupError } = await supabase
        .from("game_stats")
        .select("*")
        .eq("pi_username", piUsername)
        .maybeSingle()

      if (lookupError) {
        console.error("[GameStats] PiLily Sport unlock lookup failed:", lookupError.message, lookupError.code)
        return NextResponse.json(
          { error: "Failed to read stats", debug: lookupError.message },
          { status: 500 }
        )
      }

      if (existing) {
        if (existing.pilily_sport_unlocked) {
          console.log(`[GameStats] PiLily Sport already unlocked for ${piUsername}`)
          return NextResponse.json({
            success: true,
            action: "unchanged",
            stats: { ...existing, pilily_sport_unlocked: true },
          })
        }

        const { error: updateError } = await supabase
          .from("game_stats")
          .update({ pilily_sport_unlocked: true, last_played_at: now })
          .eq("pi_username", piUsername)

        if (updateError) {
          console.error("[GameStats] PiLily Sport unlock update failed:", updateError.message, updateError.code)
          return NextResponse.json(
            { error: "Failed to save PiLily Sport unlock", debug: updateError.message },
            { status: 500 }
          )
        }

        console.log(`[GameStats] PiLily Sport unlocked (update) for ${piUsername}`)
        return NextResponse.json({
          success: true,
          action: "update",
          stats: { ...existing, pilily_sport_unlocked: true, last_played_at: now },
        })
      }

      const insertPayload = {
        pi_username: piUsername,
        total_games: 0,
        total_coins: 0,
        best_score: 0,
        best_time: null,
        current_streak: 0,
        best_streak: 0,
        pilily_sport_unlocked: true,
        last_played_at: now,
      }

      const { error: insertError } = await supabase.from("game_stats").insert(insertPayload)

      if (insertError) {
        console.error("[GameStats] PiLily Sport unlock insert failed:", insertError.message, insertError.code)
        return NextResponse.json(
          { error: "Failed to save PiLily Sport unlock", debug: insertError.message },
          { status: 500 }
        )
      }

      console.log(`[GameStats] PiLily Sport unlocked (insert) for ${piUsername}`)
      return NextResponse.json({ success: true, action: "insert", stats: insertPayload })
    }

    if (body.setPililyGoldenUnlocked === true) {
      const supabase = createWriteClient()
      const now = new Date().toISOString()
      const { data: existing, error: lookupError } = await supabase
        .from("game_stats")
        .select("*")
        .eq("pi_username", piUsername)
        .maybeSingle()

      if (lookupError) {
        console.error("[GameStats] PiLily Golden unlock lookup failed:", lookupError.message, lookupError.code)
        return NextResponse.json(
          { error: "Failed to read stats", debug: lookupError.message },
          { status: 500 }
        )
      }

      if (existing) {
        if (existing.pilily_golden_unlocked) {
          console.log(`[GameStats] PiLily Golden already unlocked for ${piUsername}`)
          return NextResponse.json({
            success: true,
            action: "unchanged",
            stats: { ...existing, pilily_golden_unlocked: true },
          })
        }

        const { error: updateError } = await supabase
          .from("game_stats")
          .update({ pilily_golden_unlocked: true, last_played_at: now })
          .eq("pi_username", piUsername)

        if (updateError) {
          console.error("[GameStats] PiLily Golden unlock update failed:", updateError.message, updateError.code)
          return NextResponse.json(
            { error: "Failed to save PiLily Golden unlock", debug: updateError.message },
            { status: 500 }
          )
        }

        console.log(`[GameStats] PiLily Golden unlocked (update) for ${piUsername}`)
        return NextResponse.json({
          success: true,
          action: "update",
          stats: { ...existing, pilily_golden_unlocked: true, last_played_at: now },
        })
      }

      const insertPayload = {
        pi_username: piUsername,
        total_games: 0,
        total_coins: 0,
        best_score: 0,
        best_time: null,
        current_streak: 0,
        best_streak: 0,
        pilily_golden_unlocked: true,
        last_played_at: now,
      }

      const { error: insertError } = await supabase.from("game_stats").insert(insertPayload)

      if (insertError) {
        console.error("[GameStats] PiLily Golden unlock insert failed:", insertError.message, insertError.code)
        return NextResponse.json(
          { error: "Failed to save PiLily Golden unlock", debug: insertError.message },
          { status: 500 }
        )
      }

      console.log(`[GameStats] PiLily Golden unlocked (insert) for ${piUsername}`)
      return NextResponse.json({ success: true, action: "insert", stats: insertPayload })
    }

    const score = Math.max(0, Math.floor(Number(body.score ?? 0)))
    const coins = Math.max(0, Math.floor(Number(body.coins ?? body.score ?? 0)))
    const gameTime =
      body.gameTime !== undefined && body.gameTime !== null
        ? Math.max(0, Math.floor(Number(body.gameTime)))
        : null
    const currentStreak = Math.max(0, Math.floor(Number(body.currentStreak ?? 0)))
    const bestStreak = Math.max(0, Math.floor(Number(body.bestStreak ?? 0)))
    const now = new Date().toISOString()

    const supabase = createWriteClient()

    const { data: existing, error: lookupError } = await supabase
      .from("game_stats")
      .select("*")
      .eq("pi_username", piUsername)
      .maybeSingle()

    if (lookupError) {
      console.error("[GameStats] Lookup failed:", lookupError.message, lookupError.code)
      return NextResponse.json(
        { error: "Failed to read stats", debug: lookupError.message },
        { status: 500 }
      )
    }

    if (existing) {
      const prevBest = existing.best_score ?? 0
      const newBestScore = Math.max(prevBest, score)
      const prevBestTime = existing.best_time as number | null
      let newBestTime = prevBestTime
      if (gameTime !== null) {
        newBestTime =
          prevBestTime === null || prevBestTime === undefined
            ? gameTime
            : Math.min(prevBestTime, gameTime)
      }

      const payload = {
        total_games: (existing.total_games ?? 0) + 1,
        total_coins: (existing.total_coins ?? 0) + coins,
        best_score: newBestScore,
        best_time: newBestTime,
        current_streak: currentStreak,
        best_streak: Math.max(existing.best_streak ?? 0, bestStreak, currentStreak),
        pimimi_unlocked: Boolean(existing.pimimi_unlocked),
        pibob_space_unlocked: Boolean(existing.pibob_space_unlocked),
        pibob_elegant_unlocked: Boolean(existing.pibob_elegant_unlocked),
        pilily_sport_unlocked: Boolean(existing.pilily_sport_unlocked),
        pilily_golden_unlocked: Boolean(existing.pilily_golden_unlocked),
        last_played_at: now,
      }

      const { error: updateError } = await supabase
        .from("game_stats")
        .update(payload)
        .eq("pi_username", piUsername)

      if (updateError) {
        console.error("[GameStats] Update failed:", updateError.message, updateError.code, updateError.details)
        return NextResponse.json(
          { error: "Failed to update stats", debug: updateError.message },
          { status: 500 }
        )
      }

      console.log(`[GameStats] Updated ${piUsername}: games=${payload.total_games}, best=${payload.best_score}`)
      return NextResponse.json({ success: true, action: "update", stats: { pi_username: piUsername, ...payload } })
    }

    const insertPayload = {
      pi_username: piUsername,
      total_games: 1,
      total_coins: coins,
      best_score: score,
      best_time: gameTime,
      current_streak: currentStreak,
      best_streak: Math.max(bestStreak, currentStreak),
      last_played_at: now,
    }

    const { error: insertError } = await supabase.from("game_stats").insert(insertPayload)

    if (insertError) {
      console.error("[GameStats] Insert failed:", insertError.message, insertError.code, insertError.details)
      return NextResponse.json(
        { error: "Failed to save stats", debug: insertError.message },
        { status: 500 }
      )
    }

    console.log(`[GameStats] Inserted ${piUsername}: best=${score}`)
    return NextResponse.json({ success: true, action: "insert", stats: insertPayload })
  } catch (err) {
    console.error("[GameStats] Unexpected POST error:", err)
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: "Internal server error", debug: message }, { status: 500 })
  }
}
