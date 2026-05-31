-- Align leaderboard with production schema (player_name + pi_username).
-- Safe to re-run.

ALTER TABLE IF EXISTS public.leaderboard
  ADD COLUMN IF NOT EXISTS player_name text,
  ADD COLUMN IF NOT EXISTS pi_username text,
  ADD COLUMN IF NOT EXISTS best_time integer;

UPDATE public.leaderboard
SET
  player_name = COALESCE(player_name, pi_username, username),
  pi_username = COALESCE(pi_username, player_name, username),
  username = COALESCE(username, pi_username, player_name)
WHERE player_name IS NULL OR pi_username IS NULL;

ALTER TABLE IF EXISTS public.leaderboard ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "leaderboard_public_update" ON public.leaderboard;
CREATE POLICY "leaderboard_public_update" ON public.leaderboard
  FOR UPDATE USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "game_stats_public_update" ON public.game_stats;
CREATE POLICY "game_stats_public_update" ON public.game_stats
  FOR UPDATE USING (true) WITH CHECK (true);
