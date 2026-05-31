-- Persist per-player PiBob Space unlock progression

ALTER TABLE IF EXISTS public.game_stats
ADD COLUMN IF NOT EXISTS pibob_space_unlocked boolean NOT NULL DEFAULT false;
