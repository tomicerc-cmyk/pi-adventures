-- Persist per-player PiMimi unlock progression

ALTER TABLE IF EXISTS public.game_stats
ADD COLUMN IF NOT EXISTS pimimi_unlocked boolean NOT NULL DEFAULT false;
