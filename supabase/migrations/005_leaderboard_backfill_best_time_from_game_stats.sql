-- Backfill leaderboard.best_time from game_stats for rows missing a completion time.
-- Safe to re-run: only updates leaderboard rows where best_time IS NULL.
--
-- Unit rules (match app/lib/completion-time.ts):
--   game_stats.best_time  = whole seconds (from /api/game-stats POST gameTime)
--   leaderboard.best_time = hundredths of a second (1/100 s)
-- Conversion: seconds * 100 → hundredths
-- Values already >= 10000 are treated as already hundredths and copied as-is.

UPDATE public.leaderboard AS lb
SET best_time = CASE
  WHEN gs.best_time < 10000 THEN gs.best_time * 100
  ELSE gs.best_time
END
FROM public.game_stats AS gs
WHERE lb.best_time IS NULL
  AND gs.best_time IS NOT NULL
  AND trim(gs.pi_username) <> ''
  AND (
    lb.pi_username = gs.pi_username
    OR lb.player_name = gs.pi_username
    OR lb.username = gs.pi_username
  );
