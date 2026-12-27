-- KeySense Database Schema (PostgreSQL / Supabase)
-- Matches Section 5 of the KeySense PRD

-- Enum for song difficulty
CREATE TYPE public.song_difficulty AS ENUM ('beginner', 'intermediate', 'advanced');

-- Table: songs
CREATE TABLE IF NOT EXISTS public.songs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  artist TEXT NOT NULL,
  difficulty public.song_difficulty NOT NULL DEFAULT 'beginner',
  genre TEXT NOT NULL DEFAULT 'Classical',
  key_signature TEXT NOT NULL DEFAULT 'C Major',
  bpm INTEGER NOT NULL CHECK (bpm > 20 AND bpm < 300),
  midi_url TEXT NOT NULL,
  duration_sec INTEGER NOT NULL CHECK (duration_sec > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Table: practice_sessions
CREATE TABLE IF NOT EXISTS public.practice_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  song_id UUID NOT NULL REFERENCES public.songs(id) ON DELETE CASCADE,
  accuracy_pct DOUBLE PRECISION NOT NULL CHECK (accuracy_pct >= 0 AND accuracy_pct <= 100),
  score INTEGER NOT NULL CHECK (score >= 0),
  mode TEXT NOT NULL CHECK (mode IN ('wait_mode', 'play_along')),
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for fast library queries & user history
CREATE INDEX IF NOT EXISTS idx_songs_difficulty ON public.songs(difficulty);
CREATE INDEX IF NOT EXISTS idx_practice_sessions_user_song
  ON public.practice_sessions(user_id, song_id, completed_at DESC);

-- Row Level Security (RLS)
ALTER TABLE public.songs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.practice_sessions ENABLE ROW LEVEL SECURITY;

-- Songs are readable by everyone
CREATE POLICY "Songs are publicly readable"
  ON public.songs
  FOR SELECT
  USING (true);

-- Users can read and insert their own practice sessions
CREATE POLICY "Users can view their own practice sessions"
  ON public.practice_sessions
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own practice sessions"
  ON public.practice_sessions
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);
