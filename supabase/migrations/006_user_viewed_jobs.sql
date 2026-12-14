-- Migration 006: Per-User Recently Viewed Jobs Synchronization
-- Stores unique job IDs opened by authenticated users so viewed indicators
-- persist and sync across devices without altering existing tables.

CREATE TABLE IF NOT EXISTS public.user_viewed_jobs (
  user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  job_id TEXT NOT NULL,
  viewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, job_id)
);

CREATE INDEX IF NOT EXISTS idx_user_viewed_jobs_user_viewed_at
  ON public.user_viewed_jobs (user_id, viewed_at DESC);

ALTER TABLE public.user_viewed_jobs ENABLE ROW LEVEL SECURITY;
