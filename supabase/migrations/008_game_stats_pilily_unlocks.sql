-- Persist per-player PiLily collection unlock progression

ALTER TABLE IF EXISTS public.game_stats
ADD COLUMN IF NOT EXISTS pilily_sport_unlocked boolean NOT NULL DEFAULT false;

ALTER TABLE IF EXISTS public.game_stats
ADD COLUMN IF NOT EXISTS pilily_golden_unlocked boolean NOT NULL DEFAULT false;
