-- Pi Adventures leaderboard (run in Supabase SQL Editor or: supabase db push)

CREATE TABLE IF NOT EXISTS public.leaderboard (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username text NOT NULL UNIQUE,
  score integer NOT NULL DEFAULT 0 CHECK (score >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS leaderboard_score_desc_idx ON public.leaderboard (score DESC);

ALTER TABLE public.leaderboard ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "leaderboard_public_select" ON public.leaderboard;
DROP POLICY IF EXISTS "leaderboard_public_insert" ON public.leaderboard;
DROP POLICY IF EXISTS "leaderboard_public_update" ON public.leaderboard;

CREATE POLICY "leaderboard_public_select" ON public.leaderboard
  FOR SELECT USING (true);

CREATE POLICY "leaderboard_public_insert" ON public.leaderboard
  FOR INSERT WITH CHECK (true);

CREATE POLICY "leaderboard_public_update" ON public.leaderboard
  FOR UPDATE USING (true) WITH CHECK (true);
