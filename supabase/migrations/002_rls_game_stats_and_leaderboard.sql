-- Harden RLS for leaderboard + game_stats while keeping public leaderboard reads.

ALTER TABLE IF EXISTS public.leaderboard ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.game_stats ENABLE ROW LEVEL SECURITY;

-- leaderboard policies
DROP POLICY IF EXISTS "leaderboard_public_select" ON public.leaderboard;
DROP POLICY IF EXISTS "leaderboard_public_insert" ON public.leaderboard;
DROP POLICY IF EXISTS "leaderboard_public_update" ON public.leaderboard;
DROP POLICY IF EXISTS "leaderboard_public_delete" ON public.leaderboard;

CREATE POLICY "leaderboard_public_select" ON public.leaderboard
  FOR SELECT USING (true);

CREATE POLICY "leaderboard_public_insert" ON public.leaderboard
  FOR INSERT WITH CHECK (true);

CREATE POLICY "leaderboard_public_update" ON public.leaderboard
  FOR UPDATE USING (false) WITH CHECK (false);

CREATE POLICY "leaderboard_public_delete" ON public.leaderboard
  FOR DELETE USING (false);

-- game_stats policies
DROP POLICY IF EXISTS "game_stats_public_select" ON public.game_stats;
DROP POLICY IF EXISTS "game_stats_public_insert" ON public.game_stats;
DROP POLICY IF EXISTS "game_stats_public_update" ON public.game_stats;
DROP POLICY IF EXISTS "game_stats_public_delete" ON public.game_stats;

CREATE POLICY "game_stats_public_select" ON public.game_stats
  FOR SELECT USING (true);

CREATE POLICY "game_stats_public_insert" ON public.game_stats
  FOR INSERT WITH CHECK (true);

CREATE POLICY "game_stats_public_update" ON public.game_stats
  FOR UPDATE USING (false) WITH CHECK (false);

CREATE POLICY "game_stats_public_delete" ON public.game_stats
  FOR DELETE USING (false);
