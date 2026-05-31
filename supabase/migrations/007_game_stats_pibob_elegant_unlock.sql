-- Persist per-player PiBob Elegant unlock progression

ALTER TABLE IF EXISTS public.game_stats
ADD COLUMN IF NOT EXISTS pibob_elegant_unlocked boolean NOT NULL DEFAULT false;
